
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLanguage } from '../types';

interface SubscriptionExpiryNoticeProps {
  daysLeft: number;
  language: AppLanguage;
  iconPrefix: string;
  onRenew: () => void;
  onDismiss: () => void;
}

const SubscriptionExpiryNotice: React.FC<SubscriptionExpiryNoticeProps> = ({
  daysLeft,
  language,
  iconPrefix,
  onRenew,
  onDismiss
}) => {
  const content = {
    en: {
      title: "Subscription Expiring Soon",
      message: `Your Pro subscription will expire in `,
      days: `${daysLeft} days`,
      subMessage: ". Renew now to keep enjoying unlimited features!",
      renew: "Renew Now",
      later: "Maybe Later"
    },
    id: {
      title: "Langganan Hampir Habis",
      message: `Langganan Pro kamu akan berakhir dalam `,
      days: `${daysLeft} hari`,
      subMessage: ". Perpanjang sekarang untuk tetap menikmati fitur tanpa batas!",
      renew: "Perpanjang Sekarang",
      later: "Nanti Saja"
    }
  }[language];

  return (
    <motion.div 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="absolute top-20 left-4 right-4 z-[100]"
    >
      <div className="bg-amber-50 border-2 border-theme-border rounded-2xl p-4 shadow-theme-sm flex items-start space-x-4 max-w-xl mx-auto">
        <div className="w-10 h-10 rounded-xl bg-amber-400 border-2 border-theme-border flex items-center justify-center text-white shrink-0 shadow-theme-xs">
          <i className={`${iconPrefix} fa-crown text-lg animate-pulse`}></i>
        </div>
        <div className="flex-1">
          <h4 className="text-[10px] font-black uppercase text-amber-600 mb-1">{content.title}</h4>
          <p className="text-[11px] font-bold text-theme-text leading-tight">
            {content.message}
            <span className="text-rose-500 font-black">{content.days}</span>
            {content.subMessage}
          </p>
          <div className="flex items-center space-x-3 mt-3">
            <button 
              onClick={onRenew}
              className="px-4 py-2 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
            >
              <i className={`${iconPrefix} fa-arrows-rotate mr-2`}></i>
              {content.renew}
            </button>
            <button 
              onClick={onDismiss}
              className="text-[10px] font-black uppercase text-theme-text/40 hover:text-theme-text transition-colors"
            >
              {content.later}
            </button>
          </div>
        </div>
        <button 
          onClick={onDismiss}
          className="text-theme-text/20 hover:text-theme-text transition-colors"
        >
          <i className={`${iconPrefix} fa-xmark`}></i>
        </button>
      </div>
    </motion.div>
  );
};

export default SubscriptionExpiryNotice;
