import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage } from '../types';

interface LandingPageProps {
  onLoginClick: () => void;
  onPortfolioClick: () => void;
  iconPrefix?: string;
}

const LandingPage: React.FC<LandingPageProps> = ({ onLoginClick, onPortfolioClick, iconPrefix = 'fa-solid' }) => {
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

  return (
    <div className="min-h-screen bg-retro-cream font-sans text-retro-black overflow-x-hidden selection:bg-retro-indigo selection:text-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-retro-cream/90 backdrop-blur-md border-b-4 border-retro-black px-6 py-4 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3 group cursor-pointer" onClick={() => window.scrollTo({top:0, behavior:'smooth'})}>
            <div className="w-10 h-10 bg-retro-yellow border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:rotate-12 transition-transform">
              <i className={`${iconPrefix} fa-brain text-xl`}></i>
            </div>
            <span className="text-xl font-black uppercase tracking-tighter hidden sm:block">direkapin</span>
          </div>

          <div className="hidden md:flex items-center space-x-8">
            <a href="#comparison" className="text-xs font-black uppercase tracking-widest hover:text-retro-indigo transition-colors">{t.landing.nav_comparison}</a>
            <a href="#magic" className="text-xs font-black uppercase tracking-widest hover:text-retro-indigo transition-colors">{t.landing.magic_badge}</a>
            <a href="#features" className="text-xs font-black uppercase tracking-widest hover:text-retro-indigo transition-colors">{t.landing.nav_features}</a>
          </div>

          <div className="flex items-center space-x-4">
            <button 
              onClick={toggleLang}
              className="w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center bg-white hover:bg-slate-50 transition-all shadow-[2px_2px_0px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              title="Switch Language"
            >
              <span className="text-[10px] font-black uppercase">{lang}</span>
            </button>
            <button 
              onClick={onLoginClick}
              className="px-6 py-2 bg-retro-indigo text-white border-2 border-retro-black rounded-xl text-xs font-black uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none active:scale-95 transition-all"
            >
              {t.landing.nav_start}
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-36 pb-24 px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 lg:gap-12 items-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8 text-center lg:text-left flex flex-col items-center lg:items-start"
          >
            <div className="inline-block px-4 py-2 bg-retro-yellow border-2 border-retro-black rounded-full text-[10px] sm:text-xs font-black uppercase tracking-widest shadow-[4px_4px_0px_0px_#000]">
              ✨ {t.landing.hero_badge}
            </div>
            <h1 className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-black uppercase leading-[0.9] tracking-tighter">
              {t.landing.hero_title_1}<br />
              <span className="text-retro-indigo">{t.landing.hero_title_2}</span>
            </h1>
            <p className="text-base sm:text-lg lg:text-xl font-bold text-slate-600 max-w-lg leading-relaxed">
              {t.landing.hero_desc}
            </p>
            <div className="flex flex-col sm:flex-row gap-6 pt-4 w-full sm:w-auto items-center">
              <button 
                onClick={onLoginClick}
                className="w-full sm:w-auto px-8 sm:px-10 py-4 sm:py-5 bg-retro-black text-white border-2 border-retro-black rounded-2xl text-xs sm:text-sm font-black uppercase tracking-[2px] shadow-[6px_6px_0px_0px_rgba(99,102,241,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-[0px_0px_0px_0px_rgba(99,102,241,1)] transition-all"
              >
                {t.landing.hero_cta}
              </button>
              <div className="flex items-center space-x-4 px-2">
                <div className="flex -space-x-3">
                  {[1,2,3].map(i => (
                    <img key={i} src={`https://i.pravatar.cc/100?img=${i+10}`} className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 border-retro-black bg-slate-200" alt="User" />
                  ))}
                </div>
                <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-500 text-left leading-tight max-w-[120px] sm:max-w-none">{t.landing.hero_trust}</p>
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.9, rotate: 2 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            className="relative w-full max-w-md mx-auto lg:max-w-none"
          >
            <div className="relative bg-white border-4 sm:border-8 border-retro-black rounded-[40px] sm:rounded-[60px] shadow-[16px_16px_0px_0px_rgba(0,0,0,1)] sm:shadow-[24px_24px_0px_0px_rgba(0,0,0,1)] overflow-hidden aspect-[4/5] md:aspect-square flex flex-col">
              {/* Phone Header */}
              <div className="absolute top-0 inset-x-0 h-12 border-b-4 border-retro-black bg-retro-yellow flex items-start pt-3 justify-center z-10">
                <div className="w-24 h-2 bg-retro-black flex-none rounded-full"></div>
              </div>
              <div className="absolute top-12 left-0 right-0 py-2 bg-white border-b-2 border-slate-200 flex items-center px-6 space-x-3 z-10">
                <div className="w-10 h-10 rounded-full bg-retro-indigo border-2 border-retro-black flex justify-center items-center text-white"><i className={`${iconPrefix} fa-robot`}></i></div>
                <div>
                   <div className="text-xs font-black uppercase">Direkapin AI</div>
                   <div className="text-[10px] font-bold text-emerald-500 flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> Online</div>
                </div>
              </div>
              {/* Chats */}
              <div className="w-full flex-1 bg-slate-50 flex flex-col pt-28 p-4 sm:p-6 pb-20 overflow-hidden relative">
                  <div className="mt-auto flex flex-col space-y-4">
                     <div className="bg-retro-indigo text-white border-2 border-retro-black px-4 py-3 sm:py-4 text-xs font-bold rounded-2xl rounded-tr-sm self-end max-w-[90%] sm:max-w-[85%] shadow-sm leading-relaxed">
                       {t.language === 'id' ? "Brooo, brusan gw jajan siomay 15rb di mang maman, sm beli es kelapa 5rb tunai" : "Bro, just bought some dumplings for 15k and coconut water for 5k cash"}
                     </div>
                     <div className="bg-white text-retro-black border-2 border-retro-black px-4 py-3 sm:py-4 text-xs font-bold rounded-2xl rounded-tl-sm self-start max-w-[90%] sm:max-w-[85%] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] leading-relaxed">
                       {t.language === 'id' ? "Siap genk! Rp 20.000 udah gw catat ke pengeluaran Makanan/Minuman pake metode tunai." : "Done! Recorded Rp 20.000 into Food/Drinks from your cash wallet."}
                       <br/><br/>
                       {t.language === 'id' ? "Jajan teroos!! Duit tunai lu sisa 80k tuh sisa bulan ini wkwk 😂" : "Stop snacking!! Your remaining cash is only 80k for this month 😂"}
                     </div>
                  </div>
              </div>
              {/* Phone Footer Input */}
              <div className="absolute bottom-0 inset-x-0 bg-white p-4 sm:p-6 border-t-2 border-slate-200 flex items-center space-x-3 z-10">
                 <div className="flex-1 border-2 border-retro-black rounded-full h-12 flex items-center px-4 bg-slate-100">
                    <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">Ketik Pesan...</span>
                 </div>
                 <div className="w-12 h-12 flex-none rounded-full bg-retro-yellow border-2 border-retro-black flex items-center justify-center text-retro-black shadow-[2px_2px_0px_0px_#000]">
                    <i className={`${iconPrefix} fa-microphone`}></i>
                 </div>
              </div>
            </div>
            {/* Decorative elements */}
            <div className="absolute -top-6 -right-6 sm:-top-10 sm:-right-10 w-24 h-24 sm:w-32 sm:h-32 bg-retro-rose border-4 border-retro-black rounded-full -z-10 animate-pulse"></div>
            <div className="absolute -bottom-6 -left-6 sm:-bottom-10 sm:-left-10 w-32 h-32 sm:w-40 sm:h-40 bg-emerald-400 border-4 border-retro-black rounded-[30px] sm:rounded-[40px] -z-10 rotate-12"></div>
          </motion.div>
        </div>
      </section>

      {/* Comparison Section */}
      <section id="comparison" className="py-24 px-6 bg-retro-black text-white border-y-8 border-retro-black">
        <div className="max-w-7xl mx-auto space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter text-white">{t.landing.comp_title}</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
            <div className="bg-slate-800 border-4 border-slate-700 p-8 sm:p-10 rounded-[32px] sm:rounded-[48px] space-y-8 hover:-translate-y-2 transition-transform">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-slate-700 rounded-2xl flex items-center justify-center">
                  <i className={`${iconPrefix} fa-xmark text-2xl text-slate-400`}></i>
                </div>
                <h3 className="text-xl sm:text-2xl font-black uppercase text-slate-200">{t.landing.comp_old_title}</h3>
              </div>
              <ul className="space-y-6">
                {[t.landing.comp_old_1, t.landing.comp_old_2, t.landing.comp_old_3, t.landing.comp_old_4].map((item, i) => (
                  <li key={i} className="flex items-start space-x-4 text-slate-400 font-bold text-sm leading-relaxed">
                    <i className={`${iconPrefix} fa-circle-xmark mt-1 flex-none`}></i>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-retro-yellow text-retro-black border-4 border-retro-black p-8 sm:p-10 rounded-[32px] sm:rounded-[48px] space-y-8 shadow-[12px_12px_0px_0px_rgba(255,255,255,1)] hover:-translate-y-2 transition-transform">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-white border-2 border-retro-black rounded-2xl flex items-center justify-center">
                  <i className={`${iconPrefix} fa-check text-2xl text-retro-indigo`}></i>
                </div>
                <h3 className="text-xl sm:text-2xl font-black uppercase">{t.landing.comp_new_title}</h3>
              </div>
              <ul className="space-y-6">
                {[t.landing.comp_new_1, t.landing.comp_new_2, t.landing.comp_new_3, t.landing.comp_new_4].map((item, i) => (
                  <li key={i} className="flex items-start space-x-4 font-black uppercase tracking-wide text-xs sm:text-sm leading-relaxed">
                    <i className={`${iconPrefix} fa-circle-check text-retro-indigo mt-0.5 flex-none text-xl`}></i>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* AI Magic Section */}
      <section id="magic" className="py-24 px-6 relative overflow-hidden bg-slate-50">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div className="order-2 lg:order-1 relative">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 relative z-10 w-full">
              <div className="space-y-6">
                <div className="bg-white border-4 border-retro-black p-6 rounded-[32px] shadow-[6px_6px_0px_0px_#000] hover:-translate-y-2 transition-transform h-full flex flex-col justify-center">
                  <div className="w-12 h-12 bg-emerald-500 rounded-xl border-2 border-retro-black mb-4 flex items-center justify-center text-white text-xl">
                    <i className={`${iconPrefix} fa-shield-halved`}></i>
                  </div>
                  <h4 className="font-black uppercase text-sm mb-2">{t.landing.magic_voice_title}</h4>
                  <p className="text-xs font-bold text-slate-500 leading-relaxed">{t.landing.magic_voice_desc}</p>
                </div>
              </div>
              <div className="sm:mt-12 space-y-6">
                <div className="bg-white border-4 border-retro-black p-6 rounded-[32px] shadow-[6px_6px_0px_0px_#000] hover:-translate-y-2 transition-transform h-full flex flex-col justify-center">
                  <div className="w-12 h-12 bg-retro-yellow rounded-xl border-2 border-retro-black mb-4 flex items-center justify-center text-retro-black text-xl">
                    <i className={`${iconPrefix} fa-lock`}></i>
                  </div>
                  <h4 className="font-black uppercase text-sm mb-2">{t.landing.magic_ocr_title}</h4>
                  <p className="text-xs font-bold text-slate-500 leading-relaxed">{t.landing.magic_ocr_desc}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2 space-y-8 text-center lg:text-left">
            <div className="inline-block px-4 py-2 bg-retro-rose text-white border-2 border-retro-black rounded-full text-[10px] sm:text-xs font-black uppercase tracking-widest shadow-[4px_4px_0px_0px_#000]">
              🔥 {t.landing.magic_badge}
            </div>
            <h2 className="text-5xl md:text-6xl lg:text-7xl font-black uppercase leading-[0.9] tracking-tighter">
              {t.landing.magic_title_1}<br />
              {t.landing.magic_title_2}<br />
              <span className="text-retro-indigo">{t.landing.magic_title_3}</span>
            </h2>
            <p className="text-base sm:text-lg font-bold text-slate-600 leading-relaxed max-w-lg mx-auto lg:mx-0">
              {t.landing.magic_desc}
            </p>
          </div>
        </div>
      </section>

      {/* Features Showcase */}
      <section id="features" className="py-24 px-6 bg-retro-indigo text-white border-y-8 border-retro-black">
        <div className="max-w-7xl mx-auto space-y-20">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-8 text-center lg:text-left">
              <h2 className="text-5xl md:text-6xl lg:text-7xl font-black uppercase leading-[0.9] tracking-tighter">
                {t.landing.feat_title_1}<br />
                <span className="text-retro-yellow">{t.landing.feat_title_2}</span>
              </h2>
              <p className="text-base sm:text-lg font-bold opacity-90 leading-relaxed max-w-lg mx-auto lg:mx-0">
                {t.landing.feat_desc}
              </p>
              <div className="grid sm:grid-cols-2 gap-6 pt-4 text-left">
                <div className="space-y-3 bg-white/10 p-6 rounded-3xl border-2 border-white/20 hover:bg-white/20 transition-colors">
                  <div className="flex justify-center items-center w-12 h-12 bg-retro-yellow rounded-xl border-2 border-retro-black text-retro-black mb-4">
                    <i className={`${iconPrefix} fa-receipt text-2xl`}></i>
                  </div>
                  <h4 className="font-black uppercase text-sm leading-tight">{t.landing.feat_pie_title}</h4>
                  <p className="text-xs font-bold opacity-80 leading-relaxed">{t.landing.feat_pie_desc}</p>
                </div>
                <div className="space-y-3 bg-white/10 p-6 rounded-3xl border-2 border-white/20 hover:bg-white/20 transition-colors">
                  <div className="flex justify-center items-center w-12 h-12 bg-retro-rose rounded-xl border-2 border-retro-black text-white mb-4">
                    <i className={`${iconPrefix} fa-microphone-lines text-2xl`}></i>
                  </div>
                  <h4 className="font-black uppercase text-sm leading-tight">{t.landing.feat_asset_title}</h4>
                  <p className="text-xs font-bold opacity-80 leading-relaxed">{t.landing.feat_asset_desc}</p>
                </div>
              </div>
            </div>
            
            <div className="space-y-8 text-center lg:text-left">
              <h2 className="text-3xl md:text-5xl font-black uppercase leading-[1] tracking-tighter">
                {t.landing.health_title}
              </h2>
              <p className="text-base sm:text-lg font-bold opacity-90 leading-relaxed max-w-lg mx-auto lg:mx-0">
                {t.landing.health_desc}
              </p>
              <div className="grid grid-cols-1 gap-4 pt-4">
                {[
                  { icon: 'fa-message', title: t.landing.health_report_title, desc: t.landing.health_report_desc, color: 'text-emerald-400' },
                  { icon: 'fa-brain', title: t.landing.health_budget_title, desc: t.landing.health_budget_desc, color: 'text-retro-yellow' },
                  { icon: 'fa-paper-plane', title: t.landing.health_audit_title, desc: t.landing.health_audit_desc, color: 'text-retro-rose' }
                ].map((f, i) => (
                   <div key={i} className="flex items-start space-x-4 bg-retro-black/40 p-5 rounded-2xl border-2 border-white/10">
                      <div className={`flex-none mt-1 ${f.color}`}>
                        <i className={`${iconPrefix} ${f.icon} text-xl`}></i>
                      </div>
                      <div className="text-left">
                        <h4 className="font-black uppercase text-sm mb-1">{f.title}</h4>
                        <p className="text-xs font-bold opacity-70 leading-relaxed">{f.desc}</p>
                      </div>
                   </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32 px-6 text-center bg-retro-cream">
        <div className="max-w-4xl mx-auto space-y-12">
          <h2 className="text-5xl sm:text-6xl md:text-8xl font-black uppercase leading-[0.85] tracking-tighter">
            {t.landing.cta_title_1}<br />
            {t.landing.cta_title_2}<br />
            <span className="text-retro-indigo">{t.landing.cta_title_3}</span>
          </h2>
          <p className="text-base sm:text-xl font-bold text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {t.landing.cta_desc}
          </p>
          <button 
            onClick={onLoginClick}
            className="w-full sm:w-auto px-12 py-6 bg-retro-yellow text-retro-black border-4 border-retro-black rounded-[32px] sm:rounded-[40px] text-sm sm:text-lg font-black uppercase tracking-[2px] sm:tracking-[4px] shadow-[8px_8px_0px_0px_#000] sm:shadow-[12px_12px_0px_0px_#000] hover:translate-x-1 hover:translate-y-1 hover:shadow-[0px_0px_0px_0px_#000] transition-all"
          >
            {t.landing.cta_btn}
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-50 border-t-8 border-retro-black py-20 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-12">
          <div className="col-span-2 space-y-6">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-retro-yellow border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <i className={`${iconPrefix} fa-brain text-2xl`}></i>
              </div>
              <span className="text-2xl font-black uppercase tracking-tighter">direkapin</span>
            </div>
            <p className="text-sm font-bold text-slate-500 max-w-sm leading-relaxed">
              {t.landing.footer_desc}
            </p>
          </div>
          
          <div className="space-y-6">
            <h5 className="font-black uppercase text-xs tracking-widest">{t.landing.footer_legal}</h5>
            <ul className="space-y-3 text-xs font-bold text-slate-400 uppercase">
              <li><button onClick={() => window.location.href = '/privacy.html'} className="hover:text-retro-indigo transition-colors">{t.landing.footer_privacy}</button></li>
              <li><button onClick={() => window.location.href = '/tos.html'} className="hover:text-retro-indigo transition-colors">{t.landing.footer_tos}</button></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h5 className="font-black uppercase text-xs tracking-widest">{t.landing.footer_contact}</h5>
            <div className="flex space-x-4">
              <a href="https://tiktok.com/@direkapinn" target="_blank" className="w-10 h-10 bg-slate-100 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-colors shadow-[2px_2px_0px_0px_#000]">
                <i className="fa-brands fa-tiktok"></i>
              </a>
              <a href="https://youtube.com/@direkapin-app?si=8_6QT0mvHI50T7i2" target="_blank" className="w-10 h-10 bg-slate-100 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-colors shadow-[2px_2px_0px_0px_#000]">
                <i className="fa-brands fa-youtube"></i>
              </a>
              <a href="mailto:direkapin@gmail.com" className="w-10 h-10 bg-slate-100 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-colors shadow-[2px_2px_0px_0px_#000]">
                <i className="fa-solid fa-envelope"></i>
              </a>
              <a href="https://discord.gg/W4UZf82Db" target="_blank" className="w-10 h-10 bg-slate-100 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-indigo hover:text-white transition-colors shadow-[2px_2px_0px_0px_#000]">
                <i className="fa-brands fa-discord"></i>
              </a>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-20 pt-8 border-t-2 border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-[10px] font-black uppercase text-slate-400">© 2026 DIREKAPIN. ALL RIGHTS RESERVED.</p>
          <div className="flex items-center space-x-6">
            <button 
              onClick={() => {
                window.history.pushState({}, '', '/porto.html');
                onPortfolioClick();
              }}
              className="text-[10px] font-black uppercase text-slate-400 hover:text-retro-indigo transition-colors"
            >
              App Portfolio
            </button>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-[10px] font-black uppercase text-slate-400">{t.landing.footer_status}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
