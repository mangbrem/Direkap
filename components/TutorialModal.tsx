import React, { useState } from 'react';

interface TutorialModalProps {
  t: any;
  onClose: () => void;
  iconPrefix?: string;
}

const TutorialModal: React.FC<TutorialModalProps> = ({ t, onClose, iconPrefix = 'fa-solid' }) => {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      title: t.tutorial.step1_title,
      icon: "fa-building-columns",
      color: "bg-accent",
      textColor: "text-accent-text",
      content: t.tutorial.step1_content
    },
    {
      title: t.tutorial.step2_title,
      icon: "fa-comments",
      color: "bg-retro-yellow",
      textColor: "text-theme-secondary-text",
      content: t.tutorial.step2_content
    },
    {
      title: t.tutorial.step3_title,
      icon: "fa-microphone-lines",
      color: "bg-retro-rose",
      textColor: "text-white",
      content: t.tutorial.step3_content
    },
    {
      title: t.tutorial.step4_title,
      icon: "fa-bullseye",
      color: "bg-emerald-400",
      textColor: "text-white",
      content: t.tutorial.step4_content
    },
    {
      title: t.tutorial.step5_title,
      icon: "fa-file-invoice-dollar",
      color: "bg-amber-400",
      textColor: "text-white",
      content: t.tutorial.step5_content
    },
    {
      title: t.tutorial.step6_title,
      icon: "fa-shield-halved",
      color: "bg-slate-700",
      textColor: "text-white",
      content: t.tutorial.step6_content
    }
  ];

  return (
    <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[150] flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-theme-card w-full max-w-2xl h-full sm:h-auto sm:max-h-[90vh] sm:rounded-[2.5rem] shadow-theme-lg overflow-hidden flex flex-col animate-in zoom-in-95 border-2 border-theme-border">
        
        {/* Header */}
        <div className="p-6 border-b-2 border-theme-border flex justify-between items-center bg-theme-secondary sticky top-0 z-10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-xs">
              <i className={`${iconPrefix} fa-graduation-cap text-2xl text-theme-text`}></i>
            </div>
            <div>
              <h2 className="text-xl font-black text-theme-text uppercase tracking-tight leading-none">{t.tutorial.title}</h2>
              <p className="text-[9px] font-black text-theme-text/50 uppercase mt-1">{t.tutorial.subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-xl bg-theme-card border-2 border-theme-border shadow-theme-xs flex items-center justify-center text-theme-text active:translate-x-0.5 active:translate-y-0.5 transition-all">
            <i className={`${iconPrefix} fa-xmark`}></i>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 sm:p-8 space-y-8 bg-theme-bg">
          
          <div className="grid grid-cols-1 gap-6">
            {steps.map((step, idx) => (
              <div 
                key={idx} 
                className={`p-6 rounded-[32px] border-2 border-theme-border bg-theme-card shadow-theme-sm transition-all duration-300 ${activeStep === idx ? 'ring-4 ring-accent ring-offset-4 ring-offset-theme-bg' : 'opacity-80'}`}
                onMouseEnter={() => setActiveStep(idx)}
              >
                <div className="flex items-start space-x-5">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 border-theme-border shrink-0 shadow-theme-xs ${step.color} ${step.textColor}`}>
                    <i className={`${iconPrefix} ${step.icon} text-xl`}></i>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-black uppercase tracking-widest leading-tight text-theme-text">{step.title}</h3>
                    <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                      {step.content}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pro-Tip Box */}
          <div className="bg-theme-text text-theme-bg p-7 rounded-[40px] border-2 border-theme-border shadow-theme space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-accent flex items-center">
              <i className={`${iconPrefix} fa-bolt-lightning mr-3`}></i> {t.tutorial.pro_tip_title}
            </h3>
            <p className="text-[11px] font-bold opacity-90 leading-relaxed">
              {t.tutorial.pro_tip_content}
            </p>
          </div>

          <div className="text-center pt-4">
             <p className="text-[9px] font-black text-theme-text/20 uppercase tracking-[4px]">PANDUAN SISTEM v2.1</p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 bg-theme-card border-t-2 border-theme-border sticky bottom-0 z-10 flex space-x-3">
          <button onClick={onClose} className="flex-1 py-5 bg-theme-text text-theme-bg rounded-2xl font-black text-sm uppercase tracking-widest shadow-theme active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
            {t.tutorial.btn_done}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TutorialModal;
