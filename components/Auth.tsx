import React, { useState, useEffect } from 'react';
import { authService } from '../services/firebase';
import { translations } from '../translations';
import { AppLanguage } from '../types';

interface AuthProps {
  deferredPrompt?: any;
  iconPrefix?: string;
  isResettingPassword?: boolean;
  onPasswordResetComplete?: () => void;
}

const Auth: React.FC<AuthProps> = ({ deferredPrompt, iconPrefix = 'fa-solid', isResettingPassword, onPasswordResetComplete }) => {
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showOtp, setShowOtp] = useState(false);
  const [setupUsername, setSetupUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTos, setShowTos] = useState(false);
  const [showConfirmationSent, setShowConfirmationSent] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<{message: string, code?: string} | null>(null);

  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('direkapin_landing_lang');
    return (saved as AppLanguage) || 'id';
  });

  const t = translations[lang];

  useEffect(() => {
    localStorage.setItem('direkapin_landing_lang', lang);
  }, [lang]);

  const toggleLang = () => {
    setLang(prev => prev === 'id' ? 'en' : 'id');
  };

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (newUsername.length >= 3) {
        setCheckingUsername(true);
        const { isAvailable } = await authService.checkUsernameAvailability(newUsername);
        setIsUsernameAvailable(isAvailable);
        setCheckingUsername(false);
      } else {
        setIsUsernameAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [newUsername]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, token, error } = await authService.signInWithGoogle();
      if (error) throw error;
      if (token && data?.user) {
        sessionStorage.setItem(`google_access_token_${data.user.uid}`, token);
      }
    } catch (err: any) {
      setError({ message: err.message || t.auth.error_google, code: err.status === 403 ? '403' : undefined });
      setLoading(false);
    }
  };


  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // Phone login not implemented in Firebase authService yet, but placeholder for consistency
      setError({ message: "Phone login is currently unavailable." });
    } catch (err: any) {
      setError({ message: err.message || t.auth.error_phone });
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let loginEmail = email.trim();

      // Demo User Auto Setup Intercept
      if (loginEmail.toLowerCase() === 'demo1' && password === 'demo123') {
        try {
          const { error } = await authService.signInWithEmail('demo1@direkapin.com', password);
          if (error) throw error;
        } catch (demoErr: any) {
          // If not found or invalid, attempt to create it.
          const res = await authService.signUpWithEmail('demo1@direkapin.com', password, 'demo1');
          if (res.error) throw res.error;
          
          if (res.data?.user) {
            const { doc, setDoc } = await import('firebase/firestore');
            const { db } = await import('../services/firebase');
            const { financeService } = await import('../services/financeService');
            
            const profileRef = doc(db, 'profiles', res.data.user.uid);
            await setDoc(profileRef, {
              subscriptionTier: 'pro',
              subscriptionStatus: 'active',
              subscriptionExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
              settings: {
                themeMode: 'dark',
                language: 'id',
                subscriptionTier: 'pro',
                ocrUsageCount: 0,
                liveUsageCount: 0
              }
            }, { merge: true });

            await financeService.generateDemoData();
          }
        }
        window.location.reload();
        return;
      }

      if (!loginEmail.includes('@')) {
        const { email: foundEmail, error: lookupError } = await authService.getEmailByUsername(loginEmail);
        if (lookupError) {
          throw new Error(t.auth.db_error.replace('{error}', lookupError.message));
        }
        if (!foundEmail) {
          throw new Error(t.auth.username_not_found);
        }
        loginEmail = foundEmail;
      }

      const { data, error } = await authService.signInWithEmail(loginEmail, password);
      if (error) throw error;

      if (data.user) {
        const { data: profile } = await authService.getProfile(data.user.uid);
        if (!profile || !profile.username) {
          setSetupUsername(true);
        }
      }
    } catch (err: any) {
      let msg = err.message || t.auth.error_login;
      
      if (msg.toLowerCase().includes('email-already-in-use')) {
        setError({ message: t.auth.error_email_exists });
        setLoading(false);
        return;
      }

      if (err.status === 429 || msg.toLowerCase().includes('rate limit')) {
        msg = t.auth.rate_limit;
      }
      setError({ message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleSetUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await authService.getCurrentUser();
      if (!user) throw new Error(t.auth.session_expired);
      
      const { error } = await authService.updateUsername(user.uid, user.email || '', newUsername);
      if (error) throw error;
      
      window.location.reload();
    } catch (err: any) {
      setError({ message: err.message || t.auth.fail_save_username });
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    setLoading(true);
    try {
      const { error } = await authService.resendVerificationEmail();
      if (error) throw error;
      alert(t.auth.resend_success);
    } catch (err: any) {
      setError({ message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await authService.resetPasswordForEmail(email);
      if (error) throw error;
      setResetEmailSent(true);
    } catch (err: any) {
      setError({ message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError({ message: t.language === 'en' ? 'Passwords do not match' : 'Password tidak cocok' });
      return;
    }
    if (newPassword.length < 6) {
      setError({ message: t.language === 'en' ? 'Password must be at least 6 characters' : 'Password minimal 6 karakter' });
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { error } = await authService.updatePassword(newPassword);
      if (error) throw error;
      
      alert(t.language === 'en' ? 'Password updated successfully!' : 'Password berhasil diperbarui!');
      onPasswordResetComplete?.();
    } catch (err: any) {
      setError({ message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      // console.log('User accepted the install prompt');
    }
  };

  return (
    <div className="flex min-h-screen bg-theme-bg font-sans selection:bg-accent selection:text-white">
      {/* Left Side: Decorative/Marketing (Desktop Only) */}
      <div className="hidden lg:flex lg:w-1/2 bg-accent relative overflow-hidden flex-col justify-between p-16 text-accent-text border-r-8 border-theme-border">
        <div className="relative z-10 space-y-8">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center text-accent shadow-theme-sm">
              <i className={`${iconPrefix} fa-brain text-2xl`}></i>
            </div>
            <span className="text-3xl font-black uppercase tracking-tighter italic">direkapin</span>
          </div>
          
          <h2 className="text-7xl font-black uppercase leading-[0.85] tracking-tighter">
            {t.landing.hero_title_1}<br />
            <span className="text-theme-secondary">{t.landing.hero_title_2}</span>
          </h2>
          
          <p className="text-xl font-bold opacity-80 max-w-lg leading-relaxed">
            {t.landing.hero_desc}
          </p>
        </div>

        <div className="relative z-10">
          <div className="bg-theme-card border-2 border-theme-border p-8 rounded-[40px] shadow-theme-lg">
            <div className="flex items-center space-x-6">
              <div className="w-16 h-16 bg-accent border-2 border-theme-border rounded-2xl flex items-center justify-center text-accent-text shadow-theme-sm animate-bounce">
                <i className={`${iconPrefix} fa-microphone-lines text-2xl`}></i>
              </div>
              <div>
                <p className="text-xs font-black uppercase opacity-60 tracking-widest mb-1 text-theme-text">AI Agent Active</p>
                <p className="text-lg font-black uppercase text-theme-text">"Tadi makan siang 50rb pakai BCA"</p>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative background elements */}
        <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-20%] left-[-10%] w-[800px] h-[800px] bg-theme-secondary/10 rounded-full blur-3xl"></div>
      </div>

      {/* Right Side: Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md bg-theme-card border-2 border-theme-border p-8 md:p-10 rounded-[40px] shadow-theme-lg space-y-8 animate-in zoom-in-95">
          {showConfirmationSent ? (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 bg-retro-yellow border-2 border-retro-black rounded-2xl mx-auto flex items-center justify-center shadow-[6px_6px_0px_0px_#000] animate-bounce">
                <i className={`${iconPrefix} fa-envelope-open-text text-4xl text-retro-black`}></i>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black uppercase tracking-tight">
                  {t.auth.check_email_title}
                </h2>
                <p className="text-xs font-bold text-theme-text/50 leading-relaxed">
                  {t.auth.check_email_desc.replace('{email}', email)}
                </p>
              </div>
              
              <div className="bg-theme-secondary/10 border-2 border-retro-black rounded-2xl p-4 space-y-3">
                <p className="text-[10px] font-black uppercase text-theme-text/40 tracking-widest">
                  {t.auth.resend_prompt}
                </p>
                <button 
                  onClick={handleResendConfirmation}
                  disabled={loading}
                  className="text-xs font-black uppercase text-accent underline hover:text-retro-rose transition-colors"
                >
                  {loading ? "..." : t.auth.resend_btn}
                </button>
              </div>

              <div className="pt-4 border-t-2 border-theme-border/10">
                <p className="text-[9px] font-bold text-theme-text/40 uppercase mb-4">
                  {t.auth.confirmation_tip}
                </p>
                <button 
                  onClick={() => setShowConfirmationSent(false)}
                  className="w-full py-3 bg-retro-black text-white border-2 border-retro-black rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
                >
                  {t.auth.back_to_login}
                </button>
              </div>
            </div>
          ) : isResettingPassword ? (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 bg-retro-yellow border-2 border-retro-black rounded-2xl mx-auto flex items-center justify-center shadow-[6px_6px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-shield-halved text-4xl text-retro-black`}></i>
              </div>
              
              <div className="space-y-2">
                <h2 className="text-2xl font-black uppercase tracking-tight">
                  {t.auth.set_new_password_title}
                </h2>
                <p className="text-xs font-bold text-theme-text/50 leading-relaxed">
                  {t.auth.set_new_password_desc}
                </p>
              </div>
              
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.password_label}</label>
                  <input 
                    type="password" 
                    required 
                    value={newPassword} 
                    onChange={e => setNewPassword(e.target.value)} 
                    placeholder="••••••••" 
                    className="w-full bg-theme-secondary/10 text-retro-black border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" 
                  />
                </div>
                <div className="space-y-1 text-left">
                  <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.language === 'en' ? 'Confirm Password' : 'Konfirmasi Password'}</label>
                  <input 
                    type="password" 
                    required 
                    value={confirmPassword} 
                    onChange={e => setConfirmPassword(e.target.value)} 
                    placeholder="••••••••" 
                    className="w-full bg-theme-secondary/10 text-retro-black border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" 
                  />
                </div>
                <button type="submit" disabled={loading} className="w-full py-4 bg-accent text-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  {loading ? t.auth.btn_wait : t.auth.btn_update_password}
                </button>
              </form>
            </div>
          ) : showForgotPassword ? (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 bg-retro-yellow border-2 border-retro-black rounded-2xl mx-auto flex items-center justify-center shadow-[6px_6px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-key text-4xl text-retro-black`}></i>
              </div>
              
              {!resetEmailSent ? (
                <>
                  <div className="space-y-2">
                    <h2 className="text-2xl font-black uppercase tracking-tight">
                      {t.auth.reset_password_title}
                    </h2>
                    <p className="text-xs font-bold text-theme-text/50 leading-relaxed">
                      {t.auth.reset_password_desc}
                    </p>
                  </div>
                  
                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <div className="space-y-1 text-left">
                      <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.email_label}</label>
                      <input 
                        type="email" 
                        required 
                        value={email} 
                        onChange={e => setEmail(e.target.value)} 
                        placeholder={t.auth.email_placeholder} 
                        className="w-full bg-theme-secondary/10 text-retro-black border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" 
                      />
                    </div>
                    <button type="submit" disabled={loading} className="w-full py-4 bg-accent text-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                      {loading ? t.auth.btn_wait : t.auth.btn_send_reset}
                    </button>
                  </form>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h2 className="text-2xl font-black uppercase tracking-tight text-emerald-500">
                      {t.auth.reset_link_sent_title}
                    </h2>
                    <p className="text-xs font-bold text-theme-text/50 leading-relaxed">
                      {t.auth.reset_link_sent_desc}
                    </p>
                  </div>
                </div>
              )}

              <button 
                onClick={() => { setShowForgotPassword(false); setResetEmailSent(false); }}
                className="w-full py-3 bg-retro-black text-white border-2 border-retro-black rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
              >
                {t.auth.back_to_login}
              </button>
            </div>
          ) : (
            <>
              <div className="text-center space-y-3 relative">
             <button 
               onClick={toggleLang}
               className="absolute top-0 right-0 w-10 h-10 border-2 border-theme-border rounded-xl flex items-center justify-center bg-theme-card hover:bg-theme-secondary/20 transition-all text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none text-theme-text"
             >
               {lang}
             </button>
             <div className="lg:hidden w-16 h-16 bg-accent border-2 border-theme-border rounded-2xl mx-auto flex items-center justify-center shadow-theme-sm text-accent-text">
                <i className={`${iconPrefix} fa-brain text-3xl`}></i>
             </div>
             <h1 className="text-3xl font-black uppercase tracking-tight text-theme-text">{t.auth.title}</h1>
             <p className="text-[10px] font-black uppercase text-theme-text/40 tracking-widest">{t.auth.subtitle}</p>
          </div>



        {error && (
          <div className="bg-rose-100 border-2 border-retro-rose p-3 rounded-xl space-y-2">
            <div className="text-[9px] font-black text-rose-700 uppercase flex items-center">
              <i className={`${iconPrefix} fa-circle-exclamation mr-2 text-base`}></i>
              {error.message}
            </div>
            {error.message === t.auth.error_email_exists && (
              <div className="flex gap-2 pt-1">
                <button 
                  onClick={() => { setShowForgotPassword(true); setError(null); }}
                  className="flex-1 py-2 bg-retro-black text-white rounded-lg text-[8px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
                >
                  {t.auth.forgot_password}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex p-1 bg-theme-secondary/10 border-2 border-theme-border rounded-2xl">
          <button onClick={() => setMethod('email')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${method === 'email' ? 'bg-theme-card shadow-theme-sm border border-theme-border text-theme-text' : 'text-theme-text/40'}`}>{t.auth.method_email}</button>
          <button 
            disabled
            className="flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all text-theme-text/20 relative group cursor-not-allowed"
          >
            {t.auth.method_phone}
            <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-retro-black text-white text-[8px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
              {t.language === 'en' ? 'Coming Soon' : 'Segera Hadir'}
            </span>
          </button>
        </div>

        {method === 'email' ? (
          setupUsername ? (
            <form onSubmit={handleSetUsername} className="space-y-4 animate-in slide-in-from-right-4">
              <div className="text-center space-y-2 mb-4">
                <h2 className="text-lg font-black uppercase">{t.auth.setup_username_title}</h2>
                <p className="text-[10px] font-bold text-theme-text/50">{t.auth.setup_username_desc}</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.username_label}</label>
                <div className="relative">
                  <input 
                    type="text" 
                    required 
                    value={newUsername} 
                    onChange={e => setNewUsername(e.target.value.replace(/[^a-z0-9_]/g, '').toLowerCase())} 
                    placeholder={t.auth.username_placeholder} 
                    className={`w-full bg-theme-secondary/10 text-theme-text border-2 border-theme-border rounded-xl p-3 text-xs font-bold focus:outline-none pr-10 ${isUsernameAvailable === true ? 'border-emerald-500' : isUsernameAvailable === false ? 'border-rose-500' : ''}`} 
                  />
                  <div className="absolute right-3 top-3">
                    {checkingUsername ? (
                      <i className={`${iconPrefix} fa-spinner fa-spin text-theme-text/40`}></i>
                    ) : isUsernameAvailable === true ? (
                      <i className={`${iconPrefix} fa-circle-check text-emerald-500`}></i>
                    ) : isUsernameAvailable === false ? (
                      <i className={`${iconPrefix} fa-circle-xmark text-rose-500`}></i>
                    ) : null}
                  </div>
                </div>
                {newUsername.length > 0 && newUsername.length < 3 && (
                  <p className="text-[8px] font-bold text-theme-text/40 ml-1 uppercase">{t.auth.error_username_short}</p>
                )}
                {isUsernameAvailable === false && (
                  <p className="text-[8px] font-bold text-rose-500 ml-1 uppercase">{t.auth.error_username_taken}</p>
                )}
                {isUsernameAvailable === true && (
                  <p className="text-[8px] font-bold text-emerald-500 ml-1 uppercase">{t.auth.username_available}</p>
                )}
              </div>
              <button type="submit" disabled={loading || isUsernameAvailable !== true} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black text-xs uppercase tracking-widest shadow-theme-sm disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                {loading ? t.auth.btn_saving : t.auth.btn_save_continue}
              </button>
              <button 
                type="button" 
                onClick={() => window.location.reload()} 
                className="w-full py-2 text-[10px] font-black uppercase text-theme-text/40 hover:text-accent transition-colors"
              >
                {t.auth.skip_username}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAuth} className="space-y-4">
              <div className="space-y-1">
                 <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.email_label}</label>
                <input 
                  type="text" 
                  required 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  placeholder={t.auth.email_placeholder} 
                  className="w-full bg-theme-secondary/10 text-theme-text border-2 border-theme-border rounded-xl p-3 text-xs font-bold focus:outline-none" 
                 />
               </div>
               <div className="space-y-1">
                 <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.password_label}</label>
                                   <div className="relative">
                    <input 
                      type={showPassword ? "text" : "password"} 
                      required 
                      value={password} 
                      onChange={e => setPassword(e.target.value)} 
                      placeholder="••••••••" 
                      className="w-full bg-theme-secondary/10 text-theme-text border-2 border-theme-border rounded-xl p-3 text-xs font-bold focus:outline-none pr-10" 
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-theme-text/40 hover:text-accent transition-colors"
                    >
                      <i className={`${iconPrefix} ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                    </button>
                  </div>
                   <div className="text-right">
                     <button 
                       type="button" 
                       onClick={() => setShowForgotPassword(true)}
                       className="text-[9px] font-black uppercase text-accent underline hover:text-retro-rose transition-colors"
                     >
                       {t.auth.forgot_password}
                     </button>
                   </div>
               </div>
                <button type="submit" disabled={loading} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black text-xs uppercase tracking-widest shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  {loading ? t.auth.btn_wait : t.auth.btn_login}
               </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePhoneLogin} className="space-y-4">
            {!showOtp ? (
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.phone_label}</label>
                <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+62812..." className="w-full bg-theme-secondary/10 text-theme-text border-2 border-theme-border rounded-xl p-3 text-xs font-bold focus:outline-none" />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.auth.otp_label}</label>
                <input type="text" required value={otp} onChange={e => setOtp(e.target.value)} placeholder="123456" className="w-full bg-theme-secondary/10 text-theme-text border-2 border-theme-border rounded-xl p-3 text-xs font-bold focus:outline-none text-center tracking-[1em]" />
              </div>
            )}
            <button type="submit" disabled={loading} className="w-full py-4 bg-emerald-500 text-white border-2 border-theme-border rounded-2xl font-black text-xs uppercase tracking-widest shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                {loading ? t.auth.btn_sending : showOtp ? t.auth.btn_verify_otp : t.auth.btn_send_otp}
            </button>
            {showOtp && <button type="button" onClick={() => setShowOtp(false)} className="w-full text-[9px] font-black uppercase text-theme-text/40">{t.auth.phone_wrong}</button>}
          </form>
        )}

        <div className="flex items-center space-x-4">
           <div className="flex-1 h-0.5 bg-theme-border/10"></div>
           <span className="text-[9px] font-black text-theme-text/30 uppercase">{t.auth.or}</span>
           <div className="flex-1 h-0.5 bg-theme-border/10"></div>
        </div>


        <button onClick={handleGoogleLogin} className="w-full py-4 bg-theme-card border-2 border-theme-border rounded-2xl font-black text-xs uppercase tracking-widest shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all flex items-center justify-center space-x-3 text-theme-text">
           <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
           <span>{t.auth.google_login}</span>
        </button>

        <div className="flex items-start space-x-3 p-2">
          <p className="text-[9px] font-bold text-theme-text/80 leading-tight text-center w-full">
            {t.auth.agree_disclaimer} <button onClick={() => setShowTos(true)} className="text-accent underline font-black">{t.auth.agree_tos}</button> {t.auth.agree_and} <button onClick={() => setShowPrivacy(true)} className="text-accent underline font-black">{t.auth.agree_privacy}</button>.
          </p>
        </div>

        <div className="pt-2 text-center flex flex-col items-center space-y-4">
           <div style={{display: 'none'}}></div>

           {deferredPrompt && (
             <button 
               onClick={handleInstall}
               className="flex items-center space-x-2 px-4 py-2 bg-theme-secondary/10 border-2 border-retro-black rounded-xl text-[9px] font-black uppercase shadow-[3px_3px_0px_0px_#000] hover:bg-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
             >
               <i className={`${iconPrefix} fa-download`}></i>
               <span>{translations[lang].settings.install_app}</span>
             </button>
           )}
        </div>
      </>
      )}
    </div>

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[200] flex items-center justify-center p-4">
          <div className="bg-theme-card border-2 border-theme-border w-full max-w-lg max-h-[80vh] overflow-hidden rounded-[40px] shadow-theme flex flex-col">
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary flex justify-between items-center">
              <div className="flex flex-col">
                <h3 className="text-lg font-black uppercase text-theme-text">{t.auth.privacy_title}</h3>
                <a href="/privacy.html" target="_blank" className="text-[8px] font-black text-accent underline uppercase">{t.auth.new_tab} <i className={`${iconPrefix} fa-up-right-from-square ml-1`}></i></a>
              </div>
              <button onClick={() => setShowPrivacy(false)} className="w-10 h-10 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-xs text-theme-text"><i className={`${iconPrefix} fa-xmark`}></i></button>
            </div>
            <div className="p-8 overflow-y-auto space-y-6 text-xs font-medium text-theme-text/60 leading-relaxed">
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
            </div>
          </div>
        </div>
      )}

      {/* ToS Modal */}
      {showTos && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[200] flex items-center justify-center p-4">
          <div className="bg-theme-card border-2 border-theme-border w-full max-w-lg max-h-[80vh] overflow-hidden rounded-[40px] shadow-theme flex flex-col">
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary flex justify-between items-center">
              <div className="flex flex-col">
                <h3 className="text-lg font-black uppercase text-theme-text">{t.auth.tos_title}</h3>
                <a href="/tnc.html" target="_blank" className="text-[8px] font-black text-accent underline uppercase">{t.auth.new_tab} <i className={`${iconPrefix} fa-up-right-from-square ml-1`}></i></a>
              </div>
              <button onClick={() => setShowTos(false)} className="w-10 h-10 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-xs text-theme-text"><i className={`${iconPrefix} fa-xmark`}></i></button>
            </div>
            <div className="p-8 overflow-y-auto space-y-6 text-xs font-medium text-theme-text/60 leading-relaxed">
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
                <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">5. Pemutusan Layanan</h4>
                <p>Kami berhak untuk menangguhkan atau menghentikan akses Anda ke layanan jika ditemukan pelanggaran terhadap syarat dan ketentuan ini atau penyalahgunaan sistem.</p>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
);
};

export default Auth;
