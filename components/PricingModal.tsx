import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLanguage } from '../types';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onManualPayment: (plan: 'monthly' | 'yearly') => void;
  language: AppLanguage;
  iconPrefix: string;
}

const PricingModal: React.FC<PricingModalProps> = ({ isOpen, onClose, onManualPayment, language, iconPrefix }) => {
  if (!isOpen) return null;

  const t = {
    en: {
      title: "Upgrade to Pro",
      subtitle: "Unlock the full potential of your financial co-pilot",
      free: "Free",
      pro: "Pro",
      monthly: "Monthly",
      yearly: "Yearly",
      save: "SAVE 60%+",
      features: [
        "Unlimited AI Chat & Voice",
        "Professional Accounting Reports",
        "Automatic Google Sheets Sync",
        "Multi-Account & Asset Support",
        "Exclusive Themes & Fonts",
        "Priority 24/7 AI Support",
        "Ad-Free & Auto Backups"
      ],
      current: "Current Plan",
      upgrade: "Upgrade Now",
      manual: "Manual Payment (QRIS)",
      cancel: "Maybe Later"
    },
    id: {
      title: "Upgrade ke Pro",
      subtitle: "Buka potensi penuh asisten finansial Anda",
      free: "Gratis",
      pro: "Pro",
      monthly: "Bulanan",
      yearly: "Tahunan",
      save: "DISKON 50%",
      features: [
        "AI Chat & Voice Tanpa Batas",
        "Laporan Akuntansi Profesional",
        "Sinkronisasi Google Sheets Otomatis",
        "Dukungan Banyak Akun & Aset",
        "Tema & Font Kustom Eksklusif",
        "Dukungan AI Prioritas 24/7",
        "Tanpa Iklan & Backup Otomatis"
      ],
      current: "Plan Saat Ini",
      upgrade: "Upgrade Sekarang",
      manual: "Bayar Manual (QRIS)",
      cancel: "Mungkin Nanti"
    }
  }[language];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="bg-theme-bg border-2 border-theme-border rounded-2xl w-full max-w-lg overflow-hidden shadow-theme-lg"
        >
          <div className="p-6 border-b-2 border-theme-border bg-accent text-accent-text relative">
            <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center border-2 border-theme-border rounded-lg bg-theme-bg text-theme-text active:scale-90 transition-all">
              <i className={`${iconPrefix} fa-xmark`}></i>
            </button>
            <h2 className="text-2xl font-black uppercase italic tracking-tighter">{t.title}</h2>
            <p className="text-xs font-bold opacity-80">{t.subtitle}</p>
          </div>

          <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Monthly Plan */}
              <div className="border-2 border-theme-border rounded-2xl p-4 bg-theme-card relative group hover:translate-x-1 hover:translate-y-1 transition-all">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] font-black uppercase px-2 py-1 bg-theme-secondary text-theme-secondary-text rounded-lg border-2 border-theme-border">{t.monthly}</span>
                </div>
                <div className="mb-4 flex flex-col">
                  <span className="text-[10px] font-bold text-rose-500 line-through opacity-60">Rp 49rb</span>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-2xl font-black">Rp 19rb</span>
                    <span className="text-[10px] font-bold opacity-60">/bln</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <button 
                    onClick={() => onManualPayment('monthly')}
                    className="w-full py-3 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
                  >
                    {t.upgrade}
                  </button>
                </div>
              </div>

              {/* Yearly Plan */}
              <div className="border-2 border-theme-border rounded-2xl p-4 bg-theme-secondary text-theme-secondary-text relative group hover:translate-x-1 hover:translate-y-1 transition-all">
                <div className="absolute -top-3 -right-3 bg-retro-rose text-white text-[8px] font-black uppercase px-3 py-1.5 rounded-full border-2 border-theme-border rotate-12 shadow-theme-sm z-10 animate-pulse">
                  {t.save}
                </div>
                {language === 'id' && (
                  <div className="absolute -top-3 left-4 bg-accent text-white text-[7px] font-black uppercase px-2 py-1 rounded-md border-2 border-theme-border -rotate-3 shadow-theme-xs">
                    Paling Populer
                  </div>
                )}
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] font-black uppercase px-2 py-1 bg-theme-bg text-theme-text rounded-lg border-2 border-theme-border">{t.yearly}</span>
                </div>
                <div className="mb-4 flex flex-col">
                  <span className="text-[10px] font-bold text-rose-500 line-through opacity-60">Rp 299rb</span>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-2xl font-black">Rp 149rb</span>
                    <span className="text-[10px] font-bold opacity-60">/thn</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <button 
                    onClick={() => onManualPayment('yearly')}
                    className="w-full py-3 bg-theme-bg text-theme-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
                  >
                    {t.upgrade}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <p className="text-[10px] font-black uppercase text-theme-text/50">{language === 'en' ? 'What you get:' : 'Apa yang Anda dapatkan:'}</p>
              {t.features.map((f, i) => (
                <div key={i} className="flex items-center space-x-3">
                  <div className="w-5 h-5 rounded-lg border-2 border-theme-border bg-emerald-400 flex items-center justify-center flex-shrink-0">
                    <i className={`${iconPrefix} fa-check text-[10px] text-white`}></i>
                  </div>
                  <span className="text-xs font-bold">{f}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 bg-theme-border/5 flex justify-center">
            <button onClick={onClose} className="text-[10px] font-black uppercase opacity-60 hover:opacity-100 transition-all">
              {t.cancel}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default PricingModal;
