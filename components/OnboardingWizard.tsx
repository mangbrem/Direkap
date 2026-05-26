
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppSettings, Account, Budget, Category } from '../types';
import { authService } from '../services/firebase';
import { auth } from '../services/firebase';

interface OnboardingWizardProps {
  t: any;
  onComplete: (data: {
    userName: string;
    username?: string;
    password?: string;
    useDemoData?: boolean;
    accounts: Partial<Account>[];
    budgets: Budget[];
  }) => void;
  iconPrefix: string;
  isSyncing?: boolean;
}

const formatValue = (val: string | number, language: string) => {
  if (val === undefined || val === null || val === '') return '';
  const str = String(val);
  const isNegative = str.startsWith('-');
  const clean = str.replace(/[^\d]/g, '');
  if (!clean) return isNegative ? '-' : '';
  const formatted = new Intl.NumberFormat(language === 'id' ? 'id-ID' : 'en-US').format(parseInt(clean));
  return isNegative ? `-${formatted}` : formatted;
};

const unformatValue = (val: string) => {
  const str = String(val);
  const isNegative = str.startsWith('-');
  const clean = str.replace(/[^\d]/g, '');
  return isNegative ? `-${clean}` : clean;
};

const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ t, onComplete, iconPrefix, isSyncing }) => {
  const [step, setStep] = useState(1);
  const [userName, setUserName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [useDemoData, setUseDemoData] = useState(false);
  
  const [initialAccounts, setInitialAccounts] = useState<Partial<Account>[]>([
    { name: t.language === 'en' ? 'Cash' : 'Tunai', balance: 0, type: 'cash', color: '#10b981' }
  ]);

  const hasPasswordProvider = auth.currentUser?.providerData.some(p => p.providerId === 'password');

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (username.length >= 3) {
        setCheckingUsername(true);
        const { isAvailable } = await authService.checkUsernameAvailability(username);
        setIsUsernameAvailable(isAvailable);
        setCheckingUsername(false);
      } else {
        setIsUsernameAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [username]);

  const handleNext = () => {
    if (step === 1) {
      if (!userName.trim()) return;
      if (username.length < 3 || isUsernameAvailable === false) {
        alert(t.language === 'en' ? "Please choose a valid & available username!" : "Silakan pilih username yang valid & tersedia!");
        return;
      }
      if (!hasPasswordProvider) {
        if (password.length < 6) {
          alert(t.language === 'en' ? "Password must be at least 6 characters!" : "Password minimal 6 karakter!");
          return;
        }
        if (password !== confirmPassword) {
          alert(t.language === 'en' ? "Passwords do not match!" : "Password tidak cocok!");
          return;
        }
      }
    }
    
    if (step === 2 && !useDemoData) {
      // Validate accounts in step 2
      const hasEmptyName = initialAccounts.some(acc => !acc.name?.trim());
      if (hasEmptyName) {
        alert(t.language === 'en' ? "Please give all your wallets a name!" : "Harap beri nama untuk semua dompetmu!");
        return;
      }
    }

    if (step < 3) setStep(step + 1);
    else {
      onComplete({
        userName,
        username,
        password: (!hasPasswordProvider && password.length >= 6) ? password : undefined,
        useDemoData,
        accounts: useDemoData ? [] : initialAccounts,
        budgets: []
      });
    }
  };

  const updateAccount = (index: number, field: keyof Account, value: any) => {
    const newAccounts = [...initialAccounts];
    newAccounts[index] = { ...newAccounts[index], [field]: value };
    setInitialAccounts(newAccounts);
  };

  const addAccount = () => {
    setInitialAccounts([...initialAccounts, { name: '', balance: 0, type: 'bank', color: '#6366f1' }]);
  };

  const removeAccount = (index: number) => {
    if (initialAccounts.length > 1) {
      setInitialAccounts(initialAccounts.filter((_, i) => i !== index));
    }
  };

  const handleSkipWallets = () => {
    setUseDemoData(false);
    setInitialAccounts([]);
    setStep(3);
  };

  const handleDemoData = () => {
    setUseDemoData(true);
    setStep(3);
  };

  const handleSkip = () => {
    if (step === 1) return; // Can't skip step 1
    onComplete({
      userName: userName || 'User',
      username,
      password: (!hasPasswordProvider && password.length >= 6) ? password : undefined,
      useDemoData: false,
      accounts: [],
      budgets: []
    });
  };

  return (
    <div className="fixed inset-0 z-[100] bg-theme-bg/95 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="w-full max-w-lg bg-theme-card border-2 border-theme-border shadow-theme-lg p-5 sm:p-10 relative overflow-hidden"
      >
        {/* Skip Button */}
        {step > 1 && (
          <button 
            onClick={handleSkip}
            className="absolute top-6 right-6 z-10 text-[8px] font-black uppercase tracking-widest text-theme-text/30 hover:text-retro-rose transition-colors"
          >
            {t.language === 'en' ? "Skip for now" : "Lewati dulu"}
          </button>
        )}

        {/* Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-3 bg-theme-border/10">
          <motion.div 
            className="h-full bg-accent"
            initial={{ width: '0%' }}
            animate={{ width: `${(step / 3) * 100}%` }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          />
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div 
              key="step1"
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              className="space-y-8 py-4"
            >
              <div className="text-center space-y-4">
                <div className="w-24 h-24 bg-accent/20 rounded-[2rem] flex items-center justify-center mx-auto border-2 border-theme-border shadow-theme rotate-3">
                  <i className={`${iconPrefix} fa-hand-wave text-4xl text-accent`}></i>
                </div>
                <div>
                  <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tighter leading-none mb-2">
                    {t.language === 'en' ? "Welcome!" : "Selamat Datang!"}
                  </h2>
                  <p className="text-sm sm:text-base text-theme-text/60 font-bold uppercase tracking-widest">
                    {t.language === 'en' ? "Let's personalize your experience." : "Mari personalisasi pengalamanmu."}
                  </p>
                </div>
              </div>

              <div className="space-y-4 max-h-[45vh] overflow-y-auto pr-2 custom-scrollbar">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-theme-text/40 ml-1">
                    {t.language === 'en' ? "What's your nickname?" : "Siapa nama panggilanmu?"}
                  </label>
                  <input 
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="e.g. Budi"
                    className="w-full p-4 bg-theme-bg border-2 border-theme-border shadow-theme focus:shadow-none focus:translate-x-1 focus:translate-y-1 transition-all outline-none font-black text-lg uppercase tracking-tighter"
                    autoFocus
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-theme-text/40 ml-1">
                    Username
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-theme-text/40">@</span>
                    <input 
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/[^a-z0-9_]/g, '').toLowerCase())}
                      placeholder="budi123"
                      className={`w-full p-4 pl-10 bg-theme-bg border-2 border-theme-border shadow-theme focus:shadow-none focus:translate-x-1 focus:translate-y-1 transition-all outline-none font-black text-lg ${isUsernameAvailable === true ? 'border-emerald-500' : isUsernameAvailable === false ? 'border-rose-500' : ''}`}
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      {checkingUsername ? (
                        <i className={`${iconPrefix} fa-spinner fa-spin text-theme-text/40`}></i>
                      ) : isUsernameAvailable === true ? (
                        <i className={`${iconPrefix} fa-circle-check text-emerald-500 text-lg`}></i>
                      ) : isUsernameAvailable === false ? (
                        <i className={`${iconPrefix} fa-circle-xmark text-rose-500 text-lg`}></i>
                      ) : null}
                    </div>
                  </div>
                  {username.length > 0 && username.length < 3 && (
                    <p className="text-[8px] font-bold text-theme-text/40 ml-1 uppercase">Username minimal 3 karakter</p>
                  )}
                  {isUsernameAvailable === false && (
                    <p className="text-[8px] font-bold text-rose-500 ml-1 uppercase">Username tidak tersedia</p>
                  )}
                </div>

                {!hasPasswordProvider && (
                  <>
                    <div className="bg-emerald-500/10 border-2 border-emerald-500 p-3 rounded-xl mb-4">
                      <p className="text-[9px] font-black uppercase text-emerald-700 tracking-widest leading-relaxed">
                        {t.language === 'en' 
                          ? "You logged in with Google! Please set a password so you can also log in using your email later." 
                          : "Kamu login dengan Google! Silakan buat password agar kamu juga bisa login menggunakan email nanti."
                        }
                      </p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-theme-text/40 ml-1">
                        Password
                      </label>
                      <input 
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full p-4 bg-theme-bg border-2 border-theme-border shadow-theme focus:shadow-none focus:translate-x-1 focus:translate-y-1 transition-all outline-none font-black text-lg"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-theme-text/40 ml-1">
                        {t.language === 'en' ? 'Confirm Password' : 'Konfirmasi Password'}
                      </label>
                      <input 
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full p-4 bg-theme-bg border-2 border-theme-border shadow-theme focus:shadow-none focus:translate-x-1 focus:translate-y-1 transition-all outline-none font-black text-lg"
                      />
                    </div>
                  </>
                )}
              </div>

              <button 
                onClick={handleNext}
                disabled={!userName.trim() || username.length < 3 || isUsernameAvailable === false || (!hasPasswordProvider && password.length < 6)}
                className="w-full p-5 bg-accent text-accent-text border-2 border-theme-border shadow-[6px_6px_0_0_#000] hover:shadow-none hover:translate-x-1.5 hover:translate-y-1.5 active:scale-95 transition-all font-black text-xl uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                {t.language === 'en' ? "Next Step" : "Langkah Berikutnya"} 
                <i className="fa-solid fa-arrow-right ml-3 group-hover:translate-x-2 transition-transform"></i>
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              key="step2"
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              className="space-y-8 py-4"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tighter leading-none">
                  {t.language === 'en' ? "Your Wallets" : "Dompet Kamu"}
                </h2>
                <p className="text-xs sm:text-sm text-theme-text/60 font-bold uppercase tracking-widest">
                  {t.language === 'en' ? "Add your current balances to start tracking." : "Masukkan saldo saat ini untuk mulai mencatat."}
                </p>
              </div>

              <div className="space-y-4 max-h-[45vh] overflow-y-auto pr-2 custom-scrollbar">
                {initialAccounts.map((acc, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={idx} 
                    className="p-5 bg-theme-bg border-2 border-theme-border shadow-theme space-y-4 relative"
                  >
                    <div className="flex gap-3">
                      <div className="flex-1 space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">Nama Akun</label>
                        <input 
                          type="text"
                          value={acc.name || ''}
                          onChange={(e) => updateAccount(idx, 'name', e.target.value)}
                          placeholder="e.g. BCA / Cash"
                          className="w-full p-3 bg-theme-card border-2 border-theme-border font-black uppercase text-xs outline-none focus:border-accent transition-colors"
                        />
                      </div>
                      <div className="w-32 space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">Tipe</label>
                        <select 
                          value={acc.type || ''}
                          onChange={(e) => updateAccount(idx, 'type', e.target.value)}
                          className="w-full p-3 bg-theme-card border-2 border-theme-border font-black uppercase text-[10px] outline-none focus:border-accent transition-colors"
                        >
                          <option value="cash">{t.language === 'en' ? 'Cash' : 'Tunai'}</option>
                          <option value="bank">Bank</option>
                          <option value="ewallet">E-Wallet</option>
                          <option value="savings">{t.language === 'en' ? 'Savings' : 'Tabungan'}</option>
                          <option value="investment">{t.language === 'en' ? 'Investment' : 'Investasi'}</option>
                          <option value="liability">{t.language === 'en' ? 'Debt/Liability' : 'Hutang'}</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">Saldo Saat Ini</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-theme-text/30 text-sm">
                          {t.language === 'en' ? '$' : 'Rp'}
                        </span>
                        <input 
                          type="text"
                          value={formatValue(acc.balance || '', t.language)}
                          onChange={(e) => updateAccount(idx, 'balance', parseFloat(unformatValue(e.target.value)) || 0)}
                          className="w-full p-3 pl-12 bg-theme-card border-2 border-theme-border font-black outline-none text-right text-lg"
                        />
                      </div>
                    </div>
                    {initialAccounts.length > 1 && (
                      <button 
                        onClick={() => removeAccount(idx)}
                        className="absolute -top-3 -right-3 w-8 h-8 bg-retro-rose border-2 border-theme-border rounded-lg flex items-center justify-center text-white shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
                      >
                        <i className="fa-solid fa-xmark text-xs"></i>
                      </button>
                    )}
                  </motion.div>
                ))}
                
                <button 
                  onClick={addAccount}
                  className="w-full p-4 border-2 border-dashed border-theme-border/30 text-theme-text/40 font-black uppercase text-[10px] tracking-widest hover:text-accent hover:border-accent hover:bg-accent/5 transition-all flex items-center justify-center space-x-2"
                >
                  <i className="fa-solid fa-plus-circle text-lg"></i> 
                  <span>{t.language === 'en' ? "Add Another Account" : "Tambah Akun Lain"}</span>
                </button>
              </div>

              <div className="space-y-3 pt-2">
                <button 
                  onClick={handleDemoData}
                  className="w-full p-4 bg-retro-emerald/20 text-retro-emerald border-2 border-retro-emerald shadow-theme hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:scale-95 transition-all font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-wand-magic-sparkles"></i>
                  {t.language === 'en' ? "Try with Demo Data" : "Coba dengan Data Demo"}
                </button>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setStep(1)}
                    className="flex-1 p-4 bg-theme-secondary text-theme-secondary-text border-2 border-theme-border shadow-theme hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:scale-95 transition-all font-black uppercase text-xs tracking-widest"
                  >
                    {t.language === 'en' ? "Back" : "Kembali"}
                  </button>
                  <button 
                    onClick={handleNext}
                    disabled={initialAccounts.some(a => !a.name)}
                    className="flex-[2] p-4 bg-accent text-accent-text border-2 border-theme-border shadow-theme hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:scale-95 transition-all font-black uppercase text-xs tracking-widest disabled:opacity-50"
                  >
                    {t.language === 'en' ? "Almost Done!" : "Hampir Selesai!"}
                  </button>
                </div>
                
                <button 
                  onClick={handleSkipWallets}
                  className="w-full text-center text-[10px] font-black uppercase tracking-widest text-theme-text/40 hover:text-accent transition-colors pt-2"
                >
                  {t.language === 'en' ? "I'll setup wallets later" : "Atur dompet nanti saja"}
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              className="space-y-8 py-4"
            >
              <div className="text-center space-y-4">
                <div className="w-24 h-24 bg-retro-emerald/20 rounded-[2rem] flex items-center justify-center mx-auto border-2 border-retro-emerald shadow-theme -rotate-3">
                  <i className={`${iconPrefix} fa-rocket text-4xl text-retro-emerald`}></i>
                </div>
                <div>
                  <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tighter leading-none mb-2">
                    {t.language === 'en' ? "Ready to Launch!" : "Siap Meluncur!"}
                  </h2>
                  <p className="text-xs sm:text-sm text-theme-text/60 font-bold uppercase tracking-widest">
                    {t.language === 'en' ? "Your financial journey starts here." : "Perjalanan keuanganmu dimulai di sini."}
                  </p>
                </div>
              </div>

              <div className="p-6 bg-retro-indigo/10 border-2 border-retro-indigo shadow-theme rounded-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:scale-150 transition-transform duration-700">
                  <i className={`${iconPrefix} fa-lightbulb text-6xl`}></i>
                </div>
                <h3 className="font-black uppercase text-retro-indigo mb-3 flex items-center text-xs tracking-widest">
                  <i className={`${iconPrefix} fa-bolt mr-2`}></i> {t.language === 'en' ? "Pro Tip" : "Tips Pro"}
                </h3>
                {useDemoData ? (
                  <p className="text-sm font-bold italic leading-relaxed text-theme-text/80">
                    {t.language === 'en' 
                      ? "You are choosing to use Demo Data to explore the app. When you are ready, go to Settings > Utilities to 'Reset Data' and start fresh!" 
                      : "Kamu memilih menggunakan Data Demo untuk mencoba aplikasi. Jika sudah siap, pergi ke Pengaturan > Utilitas untuk 'Reset Data' dan mulai catatan aslimu!"}
                  </p>
                ) : (
                  <p className="text-sm font-bold italic leading-relaxed text-theme-text/80">
                    {t.language === 'en' 
                      ? "Try saying: 'I just spent 50k for coffee using Cash' to record your first transaction!" 
                      : "Coba katakan: 'Tadi jajan kopi 50rb pakai Tunai' untuk mencatat transaksi pertamamu!"}
                  </p>
                )}
              </div>

              <button 
                onClick={handleNext}
                disabled={isSyncing}
                className="w-full p-6 sm:p-8 bg-accent text-accent-text border-2 border-theme-border shadow-theme-lg hover:shadow-none hover:translate-x-2 hover:translate-y-2 active:scale-95 transition-all font-black text-2xl sm:text-3xl uppercase tracking-tighter italic disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSyncing ? (
                  <i className="fa-solid fa-spinner fa-spin mr-3"></i>
                ) : null}
                {t.language === 'en' ? "Start Now!" : "Mulai Sekarang!"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default OnboardingWizard;
