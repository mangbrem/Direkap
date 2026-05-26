
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import { AppLanguage, AppSettings } from '../types';
import { QRIS_DATA, ADMIN_WHATSAPP_NUMBER } from '../constants';
import { financeService } from '../services/financeService';

interface ManualPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (receiptData: any) => void;
  plan: 'monthly' | 'yearly';
  language: AppLanguage;
  iconPrefix: string;
  settings: AppSettings;
}

const ManualPaymentModal: React.FC<ManualPaymentModalProps> = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  plan, 
  language, 
  iconPrefix,
  settings
}) => {
  const [step, setStep] = useState<'details' | 'confirm' | 'success'>('details');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [uniqueAmount, setUniqueAmount] = useState<number>(0);
  const qrRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (isOpen) {
      // Check if user already has a pending payment for this plan
      if (settings.manualPaymentStatus && ['waiting_for_payment', 'pending_verification'].includes(settings.manualPaymentStatus) && settings.manualPaymentPlan === plan && settings.manualPaymentAmount) {
        setUniqueAmount(settings.manualPaymentAmount);
        if (settings.manualPaymentStatus === 'pending_verification') {
          setStep('success');
        } else {
          setStep('confirm');
        }
      } else {
        // Generate new unique amount
        generateNewUniqueAmount();
      }
    }
  }, [isOpen, plan]); // Removed settings to prevent overwrite during UI interaction

  const generateNewUniqueAmount = () => {
    const baseAmount = plan === 'monthly' ? 19000 : 149000;
    const randomSuffix = Math.floor(Math.random() * 900) + 100;
    setUniqueAmount(baseAmount + randomSuffix);
    setStep('details');
  };

  const planName = plan === 'monthly' ? (language === 'en' ? 'Monthly' : 'Bulanan') : (language === 'en' ? 'Yearly' : 'Tahunan');

  // Helper to calculate CRC16 for QRIS
  const calculateCRC16 = (str: string): string => {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
        crc ^= str.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
            if ((crc & 0x8000) !== 0) {
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
            } else {
                crc = (crc << 1) & 0xFFFF;
            }
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  };

  const getDynamicQRIS = (baseQR: string, payAmount: number): string => {
    try {
      let str = baseQR.trim();
      // Buang CRC lama
      if (str.length > 4) {
        str = str.substring(0, str.length - 4);
      }

      // Ubah statis ke dinamis
      const tag01Index = str.indexOf("010211");
      if (tag01Index !== -1 && tag01Index < 20) {
        str = str.substring(0, tag01Index) + "010212" + str.substring(tag01Index + 6);
      }

      // Handle Amount (Tag 54)
      const amountStr = Math.floor(payAmount).toString();
      const tag54 = `54${amountStr.length.toString().padStart(2, '0')}${amountStr}`;

      // Cari Tag 58 (Country Code) sebagai patokan posisi Tag 54
      const tag58Index = str.indexOf("5802");
      if (tag58Index !== -1) {
        const tag54Index = str.indexOf("54");
        if (tag54Index !== -1 && tag54Index < tag58Index) {
          const existingLen = parseInt(str.substring(tag54Index + 2, tag54Index + 4));
          str = str.substring(0, tag54Index) + tag54 + str.substring(tag54Index + 4 + existingLen);
        } else {
          // Insert tepat sebelum Tag 58
          str = str.substring(0, tag58Index) + tag54 + str.substring(tag58Index);
        }
      }

      // Pastikan Tag 6304 ada di akhir
      if (!str.endsWith("6304")) {
        const tag63Index = str.lastIndexOf("6304");
        if (tag63Index !== -1) {
          str = str.substring(0, tag63Index) + str.substring(tag63Index + 4) + "6304";
        } else {
          str += "6304";
        }
      }

      // Kalkulasi CRC baru
      const newCRC = calculateCRC16(str);
      return str + newCRC;
    } catch (e) {
      console.error("Error generating dynamic QRIS:", e);
      return baseQR;
    }
  };

  const finalQRIS = getDynamicQRIS(QRIS_DATA, uniqueAmount || (plan === 'monthly' ? 19000 : 149000));

  const t = {
    en: {
      title: "Manual Payment",
      subtitle: `Upgrade to Pro (${planName} Plan)`,
      qris: "QRIS (All E-Wallets)",
      instructions: "Instructions",
      qrisInstructions: "Scan the QR code below using your favorite E-Wallet (DANA, OVO, GoPay, ShopeePay, or Banking app).",
      amountToPay: "Amount to Pay",
      confirmTitle: "Confirm Payment",
      confirmInstructions: "Once you have made the payment, click the button below to notify our team. We will verify your payment within 24 hours.",
      confirmButton: "I Have Paid",
      chatAdmin: "Chat Admin (WhatsApp)",
      back: "Back",
      close: "Close",
      verifying: "Submitting...",
      success: "Payment Notification Sent!",
      successSub: "We are verifying your payment. Your Pro status will be active soon.",
      downloadQR: "Download QR Code"
    },
    id: {
      title: "Pembayaran Manual",
      subtitle: `Upgrade ke Pro (Plan ${planName})`,
      qris: "QRIS (Semua E-Wallet)",
      instructions: "Instruksi",
      qrisInstructions: "Scan kode QR di bawah menggunakan E-Wallet favorit Anda (DANA, OVO, GoPay, ShopeePay, atau aplikasi Bank).",
      amountToPay: "Nominal Bayar",
      confirmTitle: "Konfirmasi Pembayaran",
      confirmInstructions: "Setelah melakukan pembayaran, klik tombol di bawah untuk memberitahu tim kami. Kami akan memverifikasi pembayaran Anda dalam waktu 24 jam.",
      confirmButton: "Saya Sudah Bayar",
      chatAdmin: "Chat Admin (WhatsApp)",
      back: "Kembali",
      close: "Tutup",
      verifying: "Mengirim...",
      success: "Notifikasi Pembayaran Terkirim!",
      successSub: "Kami sedang memverifikasi pembayaran Anda. Status Pro akan aktif segera setelah diverifikasi.",
      downloadQR: "Unduh Kode QR"
    }
  }[language];

  const handleNextStep = async () => {
    setIsGenerating(true);
    try {
      const updatedSettings: AppSettings = {
        ...settings,
        manualPaymentStatus: 'waiting_for_payment',
        manualPaymentAmount: uniqueAmount,
        manualPaymentPlan: plan,
        manualPaymentDate: new Date().toISOString()
      };
      await financeService.saveSettings(updatedSettings);
      setStep('confirm');
    } catch (error) {
      console.error("Failed to save payment request:", error);
      alert(language === 'en' ? "Failed to save payment request. Please try again." : "Gagal menyimpan permintaan pembayaran. Silakan coba lagi.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      const updatedSettings: AppSettings = {
        ...settings,
        manualPaymentStatus: 'pending_verification',
        manualPaymentAmount: uniqueAmount,
        manualPaymentPlan: plan,
        manualPaymentDate: new Date().toISOString()
      };
      await financeService.saveSettings(updatedSettings);
      await onConfirm({ method: 'qris', plan, amount: uniqueAmount });
      setStep('success');
    } catch (error) {
      console.error("Failed to confirm payment:", error);
      alert(language === 'en' ? "Failed to confirm payment. Please try again." : "Gagal mengonfirmasi pembayaran. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppChat = () => {
    const message = language === 'en' 
      ? `Hello Admin, I want to confirm my manual payment for the Pro ${planName} plan (Amount: Rp ${uniqueAmount.toLocaleString('id-ID')}). My Email: ${settings.userEmail}`
      : `Halo Admin, saya ingin konfirmasi pembayaran manual untuk paket Pro ${planName} (Nominal: Rp ${uniqueAmount.toLocaleString('id-ID')}). Email saya: ${settings.userEmail}`;
    
    const adminNumber = ADMIN_WHATSAPP_NUMBER;
    window.open(`https://wa.me/${adminNumber}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleDownloadQR = () => {
    if (qrRef.current) {
      const canvas = qrRef.current;
      const url = canvas.toDataURL("image/png");
      const link = document.createElement('a');
      link.download = `QRIS_Direkapin_${planName}_${uniqueAmount}.png`;
      link.href = url;
      link.click();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="bg-theme-bg border-2 border-theme-border rounded-2xl w-full max-w-md overflow-hidden shadow-theme-lg relative max-h-[90vh] flex flex-col"
          >
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary text-theme-secondary-text relative shrink-0">
            <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center border-2 border-theme-border rounded-lg bg-theme-bg text-theme-text active:scale-90 transition-all">
              <i className={`${iconPrefix} fa-xmark`}></i>
            </button>
            <h2 className="text-xl font-black uppercase italic tracking-tighter">{t.title}</h2>
            <p className="text-[10px] font-bold opacity-80">{t.subtitle}</p>
          </div>

          <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
            {step === 'details' && (
              <div className="space-y-6">
                <div className="bg-theme-secondary/10 border-2 border-theme-border rounded-2xl p-4 text-center">
                  <p className="text-[10px] font-black uppercase text-theme-text/60 mb-1">{t.amountToPay}</p>
                  <p className="text-3xl font-black text-accent">Rp {uniqueAmount.toLocaleString('id-ID')}</p>
                  <div className="mt-2 bg-theme-bg/50 px-3 py-1 rounded-full border border-theme-border/20 inline-block">
                    <p className="text-[9px] font-bold text-retro-rose">
                      {language === 'en' ? '* Includes unique 3-digit code for verification' : '* Termasuk 3 digit angka unik untuk verifikasi'}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-black uppercase text-theme-text/60">{t.instructions}</p>
                  
                  <div className="space-y-4 text-center">
                    <p className="text-[11px] font-bold leading-tight">{t.qrisInstructions}</p>
                      <motion.div 
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.2 }}
                        className="relative inline-block p-4 bg-white border-2 border-theme-border rounded-2xl shadow-theme-sm"
                      >
                        {/* Generated QRIS Code */}
                        <div className="w-56 h-56 bg-white border-2 border-theme-border rounded-xl flex items-center justify-center relative overflow-hidden p-2">
                            {/* includeMargin={true} is CRITICAL for banking apps like BCA/BTN to detect the QR code */}
                            <QRCodeCanvas 
                              ref={qrRef}
                              value={finalQRIS} 
                              size={200}
                              level="H"
                              includeMargin={true}
                            />
                            <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
                              <i className={`${iconPrefix} fa-crown text-8xl rotate-12`}></i>
                            </div>
                        </div>
                        <div className="mt-2 flex items-center justify-center space-x-2">
                            <img src="https://upload.wikimedia.org/wikipedia/commons/a/a2/Logo_QRIS.svg" alt="QRIS" className="h-4" referrerPolicy="no-referrer" />
                            <span className="text-[8px] font-black uppercase opacity-40">GPN Network</span>
                        </div>
                      </motion.div>

                      <div className="flex flex-col items-center gap-2">
                        <button 
                          onClick={handleDownloadQR}
                          className="px-4 py-2 bg-theme-secondary border-2 border-theme-border rounded-xl text-[9px] font-black uppercase text-theme-text hover:bg-theme-border hover:text-theme-bg transition-all flex items-center gap-2"
                        >
                          <i className={`${iconPrefix} fa-download`}></i>
                          {t.downloadQR}
                        </button>
                      </div>
                  </div>
                </div>

                <div className="flex space-x-3">
                  <button 
                    onClick={onClose}
                    className="flex-1 py-3 bg-theme-card border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all"
                  >
                    {t.close}
                  </button>
                  <button 
                    onClick={handleNextStep}
                    disabled={isGenerating}
                    className="flex-[2] py-3 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all disabled:opacity-50"
                  >
                    {isGenerating ? "..." : "Next"}
                  </button>
                </div>
              </div>
            )}

            {step === 'confirm' && (
              <div className="space-y-6 text-center">
                <div className="w-20 h-20 bg-accent/10 rounded-full border-2 border-accent/20 flex items-center justify-center mx-auto mb-4">
                  <i className={`${iconPrefix} fa-file-invoice-dollar text-3xl text-accent`}></i>
                </div>
                <h3 className="text-lg font-black uppercase tracking-tighter">{t.confirmTitle}</h3>
                <p className="text-[11px] font-bold leading-tight text-theme-text/70">{t.confirmInstructions}</p>
                
                <div className="bg-theme-card border-2 border-theme-border rounded-2xl p-4 text-left space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[9px] font-black uppercase opacity-50">Plan</span>
                    <span className="text-[9px] font-black uppercase">{planName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[9px] font-black uppercase opacity-50">Method</span>
                    <span className="text-[9px] font-black uppercase">QRIS</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-theme-border/10">
                    <span className="text-[9px] font-black uppercase opacity-50">Total</span>
                    <span className="text-[9px] font-black text-accent">Rp {uniqueAmount.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div className="bg-retro-rose/5 border border-retro-rose/20 p-3 rounded-xl">
                  <p className="text-[9px] font-bold text-retro-rose leading-tight">
                    {language === 'en' 
                      ? "IMPORTANT: You MUST transfer the exact amount including the last 3 digits so we can verify it automatically."
                      : "PENTING: Anda WAJIB mentransfer nominal yang tepat termasuk 3 digit terakhir agar tim kami dapat memverifikasi lebih cepat."}
                  </p>
                </div>

                <div className="flex flex-col space-y-3">
                  <button 
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className="w-full py-4 bg-emerald-500 text-white border-2 border-theme-border rounded-2xl text-xs font-black uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center justify-center space-x-2">
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>{t.verifying}</span>
                      </div>
                    ) : t.confirmButton}
                  </button>
                  
                  <button 
                    onClick={handleWhatsAppChat}
                    className="w-full py-3 bg-[#25D366] text-white border-2 border-theme-border rounded-2xl text-[10px] font-black uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                  >
                    <i className="fa-brands fa-whatsapp text-lg"></i>
                    <span>{t.chatAdmin}</span>
                  </button>

                  <button 
                    onClick={() => setStep('details')}
                    disabled={isSubmitting}
                    className="text-[10px] font-black uppercase opacity-40 hover:opacity-100 transition-all"
                  >
                    {t.back}
                  </button>

                  <button 
                    onClick={generateNewUniqueAmount}
                    disabled={isSubmitting}
                    className="text-[8px] font-bold uppercase opacity-30 hover:opacity-100 transition-all mt-2"
                  >
                    {language === 'en' ? "Change Nominal / Refresh QR" : "Ganti Nominal / Segarkan QR"}
                  </button>
                </div>
              </div>
            )}

            {step === 'success' && (
              <div className="space-y-6 text-center py-4">
                <div className="w-20 h-20 bg-emerald-500/10 rounded-full border-2 border-emerald-500/20 flex items-center justify-center mx-auto mb-4">
                  <i className={`${iconPrefix} fa-circle-check text-4xl text-emerald-500 animate-bounce`}></i>
                </div>
                <h3 className="text-lg font-black uppercase tracking-tighter">{t.success}</h3>
                <p className="text-[11px] font-bold leading-tight text-theme-text/70">{t.successSub}</p>

                <div className="bg-theme-card border-2 border-theme-border rounded-2xl p-4 text-left space-y-2">
                   <div className="flex justify-between">
                    <span className="text-[9px] font-black uppercase opacity-50">Reference Amount</span>
                    <span className="text-[9px] font-black">Rp {uniqueAmount.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[9px] font-black uppercase opacity-50">Status</span>
                    <span className="text-[9px] font-black text-retro-rose uppercase">Pending Verification</span>
                  </div>
                </div>

                <div className="flex flex-col space-y-3">
                  <button 
                    onClick={handleWhatsAppChat}
                    className="w-full py-4 bg-[#25D366] text-white border-2 border-theme-border rounded-2xl text-xs font-black uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                  >
                    <i className="fa-brands fa-whatsapp text-lg"></i>
                    <span>{t.chatAdmin}</span>
                  </button>

                  <button 
                    onClick={onClose}
                    className="w-full py-3 bg-theme-bg text-theme-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
                  >
                    {t.close}
                  </button>
                </div>
              </div>
            )}
          </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ManualPaymentModal;
