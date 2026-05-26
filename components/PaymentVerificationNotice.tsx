import React from 'react';
import { motion } from 'framer-motion';
import { AppLanguage } from '../types';

interface PaymentVerificationNoticeProps {
  status: 'pending_verification' | 'approved' | 'rejected' | 'waiting_for_payment' | 'none';
  amount: number | undefined;
  expiryDaysLeft: number | null;
  subscriptionExpiry: string | null;
  language: AppLanguage;
  iconPrefix: string;
  onDismiss: () => void;
  onContactAdmin: () => void;
}

const PaymentVerificationNotice: React.FC<PaymentVerificationNoticeProps> = ({
  status,
  amount,
  expiryDaysLeft,
  subscriptionExpiry,
  language,
  iconPrefix,
  onDismiss,
  onContactAdmin
}) => {
  if (status === 'none' || status === 'waiting_for_payment') return null;

  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isPending = status === 'pending_verification';

  return (
    <motion.div 
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className="absolute top-24 left-4 right-4 z-[105]"
    >
      <div className={`border-2 rounded-2xl p-4 shadow-theme-md flex items-start space-x-4 max-w-xl mx-auto backdrop-blur-md ${
        isApproved 
          ? 'bg-emerald-50 border-emerald-400' 
          : isRejected 
          ? 'bg-rose-50 border-rose-400' 
          : 'bg-amber-50 border-amber-400'
      }`}>
        <div className={`w-12 h-12 rounded-xl border-2 border-theme-border flex items-center justify-center text-white shrink-0 shadow-theme-xs ${
          isApproved ? 'bg-emerald-500' : isRejected ? 'bg-rose-500' : 'bg-amber-400'
        }`}>
          <i className={`${iconPrefix} ${isApproved ? 'fa-check-circle animate-bounce' : isRejected ? 'fa-triangle-exclamation' : 'fa-hourglass-half animate-pulse'} text-xl`}></i>
        </div>
        <div className="flex-1">
          <h4 className={`text-[11px] font-black uppercase mb-1 ${
            isApproved ? 'text-emerald-700' : isRejected ? 'text-rose-700' : 'text-amber-700'
          }`}>
            {isApproved 
              ? (language === 'en' ? 'Payment Verified!' : 'Pembayaran Terverifikasi!')
              : isRejected
              ? (language === 'en' ? 'Payment Rejected' : 'Pembayaran Ditolak')
              : (language === 'en' ? 'Payment Verifying' : 'Sedang Diverifikasi Admin')}
          </h4>
          <p className="text-[11px] font-bold text-theme-text/80 leading-tight">
            {isApproved ? (
              language === 'en' 
                ? `Your Pro subscription has been extended! You have ${expiryDaysLeft} days remaining (ends on ${subscriptionExpiry ? new Date(subscriptionExpiry).toLocaleDateString() : ''}).`
                : `Status pro Anda berhasil ditambahkan. Sisa status pro berjalan Anda saat ini ${expiryDaysLeft} hari dan akan berakhir pada ${subscriptionExpiry ? new Date(subscriptionExpiry).toLocaleDateString('id-ID') : ''}.`
            ) : isRejected ? (
              language === 'en'
                ? `Your payment of Rp ${amount?.toLocaleString('en-US')} could not be verified. Please contact Admin for further assistance.`
                : `Pembayaran nominal Rp ${amount?.toLocaleString('id-ID')} gagal diverifikasi. Silakan hubungi Admin untuk bantuan.`
            ) : (
              language === 'en' 
                ? `Please wait while we verify your payment of Rp ${amount?.toLocaleString('en-US')}. This normally takes up to 24 hours.`
                : `Mohon tunggu maksimal 24 jam sementara Admin memverifikasi pembayaran Anda sebesar Rp ${amount?.toLocaleString('id-ID')}.`
            )}
          </p>
          
          <div className="flex items-center space-x-3 mt-4">
            {isApproved || isRejected ? (
              <button 
                onClick={onDismiss}
                className={`px-4 py-2 border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-xs transition-all flex items-center bg-white ${isApproved ? 'text-emerald-600' : 'text-rose-600'}`}
              >
                <i className={`${iconPrefix} fa-check mr-2`}></i>
                {language === 'en' ? 'Understood' : 'Mengerti'}
              </button>
            ) : (
              <button 
                onClick={onContactAdmin}
                className="px-4 py-2 bg-white text-emerald-600 border-2 border-emerald-200 rounded-xl text-[10px] font-black uppercase shadow-theme-xs transition-all flex items-center"
              >
                <i className="fa-brands fa-whatsapp mr-2 text-sm"></i>
                {language === 'en' ? 'Chat Admin' : 'Hubungi Admin'}
              </button>
            )}
            
            {isPending && (
              <button 
                onClick={onDismiss}
                className="text-[10px] font-black uppercase text-theme-text/40 hover:text-theme-text transition-colors"
                title={language === 'en' ? 'Hide this notice (Payment will still verify)' : 'Sembunyikan notice ini'}
              >
                <i className={`${iconPrefix} fa-xmark`}></i>
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default PaymentVerificationNotice;
