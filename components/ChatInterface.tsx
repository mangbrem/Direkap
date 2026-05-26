
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage, Transaction, Account, Category } from '../types';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface ChatInterfaceProps {
  messages: ChatMessage[];
  isTyping: boolean;
  currentTool?: string | null;
  accounts: Account[];
  categories: Category[];
  profileImage?: string;
  subscriptionTier?: string;
  t: any;
  formatCurrency: (val: number) => string;
  sessionTransactions?: Transaction[];
  onSendMessage: (text: string, attachment?: string, mimeType?: string) => void;
  onClearHistory: () => void;
  isClearing?: boolean;
  onEnterLiveMode: () => void;
  onManualTransaction: (t: Omit<Transaction, 'id' | 'date'> & { date?: string }) => void;
  onOpenSettings?: (tab: 'profile' | 'accounts' | 'budget' | 'recurring' | 'categories' | 'database' | 'system') => void;
  iconPrefix: string;
  quickActions?: { label: string; icon?: string; data: Partial<Transaction> }[];
  isAdmin?: boolean;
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

const ChatInterface: React.FC<ChatInterfaceProps> = ({ 
  messages, isTyping, currentTool, accounts, categories, profileImage, subscriptionTier, t, formatCurrency, sessionTransactions = [], onSendMessage, onClearHistory, isClearing, onEnterLiveMode, onManualTransaction, onOpenSettings, iconPrefix, quickActions = [], isAdmin = false
}) => {
  const [inputText, setInputText] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{data: string, type: string, name: string} | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const formatDateTimeInput = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };
  
  const [manualData, setManualData] = useState({
    description: '', amount: '', type: 'expense' as 'income' | 'expense' | 'transfer',
    category: '', accountId: accounts && accounts.length > 0 ? accounts[0].id : '', targetAccountId: accounts && accounts.length > 1 ? accounts[1].id : (accounts && accounts.length > 0 ? accounts[0].id : ''),
    date: formatDateTimeInput(new Date())
  });

  const currentCategories = useMemo(() => {
    if (!categories || !Array.isArray(categories)) return [];
    const filtered = categories.filter(c => c.type === manualData.type);
    const parents = filtered.filter(c => !c.parentId);
    const result: Category[] = [];
    parents.forEach(p => {
      result.push(p);
      const children = filtered.filter(c => c.parentId === p.id);
      result.push(...children);
    });
    return result;
  }, [manualData.type, categories]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isTyping]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    let cleanupRecognition: any = null;
    
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = t.language === 'en' ? 'en-US' : 'id-ID';
      recognition.onresult = (event: any) => {
        setInputText(prev => prev ? `${prev} ${event.results[0][0].transcript}` : event.results[0][0].transcript);
        setIsDictating(false);
      };
      recognition.onstart = () => setIsDictating(true);
      recognition.onend = () => setIsDictating(false);
      
      recognitionRef.current = recognition;
      cleanupRecognition = recognition;
    }
    
    return () => {
      if (cleanupRecognition) {
        cleanupRecognition.onresult = null;
        cleanupRecognition.onstart = null;
        cleanupRecognition.onend = null;
        try { cleanupRecognition.abort(); } catch(e) {}
      }
    };
  }, [t.language]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert(t.language === 'en' ? "File too large (max 10MB)" : "File terlalu besar (maks 10MB)");
        return;
      }
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            const maxDim = 1200;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            const base64 = dataUrl.split(',')[1];
            setSelectedFile({ data: base64, type: 'image/jpeg', name: file.name });
          };
          img.src = ev.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const base64 = (ev.target?.result as string).split(',')[1];
          setSelectedFile({ data: base64, type: file.type, name: file.name });
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSend = async () => {
    if (isTyping) return;
    if (!inputText.trim() && !selectedFile) return;
    try { await Haptics.impact({ style: ImpactStyle.Medium }); } catch(e){}
    onSendMessage(inputText, selectedFile?.data, selectedFile?.type);
    setInputText('');
    setSelectedFile(null);
  };

  const handleQuickAction = (data: Partial<Transaction>) => {
    setManualData({
      description: data.description || '',
      amount: data.amount ? data.amount.toString() : '',
      type: data.type || 'expense',
      category: data.category || '',
      accountId: data.accountId || (accounts && accounts.length > 0 ? accounts[0].id : ''),
      targetAccountId: data.targetAccountId || (accounts && accounts.length > 1 ? accounts[1].id : (accounts && accounts.length > 0 ? accounts[0].id : '')),
      date: formatDateTimeInput(new Date())
    });
    setIsManualOpen(true);
  };

  const handleManualSubmit = () => {
    if (!manualData.amount) return alert("Lengkapi data transaksi.");
    if (manualData.type === 'transfer' && manualData.accountId === manualData.targetAccountId) {
      return alert(t.language === 'en' ? "Source and target accounts must be different for transfers." : "Akun sumber dan tujuan harus berbeda untuk transfer.");
    }
    onManualTransaction({
      description: manualData.description || (manualData.type === 'transfer' ? 'Transfer' : 'Tanpa Keterangan'),
      amount: parseFloat(manualData.amount),
      type: manualData.type,
      category: manualData.type === 'transfer' ? 'Transfer' : manualData.category,
      accountId: manualData.accountId,
      targetAccountId: manualData.type === 'transfer' ? manualData.targetAccountId : undefined,
      date: new Date(manualData.date).toISOString()
    });
    setIsManualOpen(false);
    setManualData({ ...manualData, description: '', amount: '', date: formatDateTimeInput(new Date()) });
  };

  return (
    <div className="flex flex-col h-full bg-theme-bg relative overflow-hidden">
      {/* Chat Header with Clear History */}
      <div className="px-6 py-3 bg-theme-bg border-b-2 border-theme-border flex items-center justify-between z-20">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center border-2 border-theme-border shadow-theme-xs">
            <i className={`${iconPrefix} fa-robot text-accent-text text-[10px]`}></i>
          </div>
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-widest text-theme-text">Omni-Brain AI</h3>
            <p className="text-[8px] font-bold text-theme-text/40 uppercase">
              {isTyping ? (t.language === 'en' ? 'Thinking...' : 'Sedang berpikir...') : (t.language === 'en' ? 'Online' : 'Aktif')}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {showClearConfirm ? (
            <div className="flex items-center bg-retro-rose/10 border-2 border-retro-rose rounded-lg overflow-hidden animate-in fade-in slide-in-from-right-2">
              <button 
                onClick={() => setShowClearConfirm(false)}
                className="px-2 py-1 text-[8px] font-black uppercase text-retro-rose hover:bg-retro-rose/20 transition-all"
              >
                {t.common.cancel}
              </button>
              <button 
                onClick={() => {
                  onClearHistory();
                  setShowClearConfirm(false);
                }}
                disabled={isClearing}
                className="px-3 py-1 bg-retro-rose text-white text-[8px] font-black uppercase flex items-center space-x-1"
              >
                <i className={`${iconPrefix} fa-trash-can`}></i>
                <span>{t.language === 'en' ? 'Confirm' : 'Hapus'}</span>
              </button>
            </div>
          ) : (
            <button 
              onClick={() => setShowClearConfirm(true)}
              disabled={isClearing}
              className="px-3 py-1.5 bg-theme-card border-2 border-theme-border rounded-lg text-[8px] font-black uppercase text-retro-rose hover:bg-retro-rose hover:text-white transition-all shadow-theme-xs active:scale-95 flex items-center space-x-2 disabled:opacity-50"
            >
              <i className={`${iconPrefix} ${isClearing ? 'fa-spinner fa-spin' : 'fa-trash-can'}`}></i>
              <span>{t.language === 'en' ? 'Clear Chat' : 'Hapus Chat'}</span>
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-8 custom-scrollbar pt-6 max-w-5xl mx-auto w-full relative">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} group`}>
            {msg.role === 'assistant' && (
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mr-3 mt-1 shrink-0 border-2 border-theme-border shadow-theme-sm z-10 transition-transform group-hover:scale-105">
                <i className={`${iconPrefix} ${msg.isBackup && isAdmin ? 'fa-shield-heart text-white' : 'fa-robot text-accent-text'} text-xs`}></i>
              </div>
            )}
            <div className={`max-w-[85%] md:max-w-[75%] p-5 border-2 border-theme-border shadow-theme transition-all duration-300 relative ${msg.role === 'user' 
              ? 'bg-accent text-accent-text rounded-3xl rounded-tr-md ml-8' 
              : 'bg-theme-card text-theme-text rounded-3xl rounded-tl-md'}`}>
              
              {msg.role === 'user' && (
                <div className="absolute -top-4 -right-2 w-8 h-8 rounded-lg bg-theme-card border-2 border-theme-border shadow-theme-sm flex items-center justify-center overflow-hidden z-10">
                  {profileImage?.startsWith('fa-') ? (
                    <i className={`${iconPrefix} ${profileImage} text-[10px] text-accent`}></i>
                  ) : profileImage ? (
                    <img src={profileImage} alt="User" className="w-full h-full object-cover" />
                  ) : (
                    <i className={`${iconPrefix} fa-user text-[10px] text-slate-300`}></i>
                  )}
                </div>
              )}
              
              {msg.role === 'assistant' && msg.isBackup && isAdmin && (
                <div className="absolute -top-3 left-6 bg-retro-rose border-2 border-retro-black px-2 py-0.5 rounded-lg shadow-[2px_2px_0px_0px_#1a1a1a]">
                  <span className="text-[8px] font-black text-white uppercase tracking-widest">Backup AI</span>
                </div>
              )}

              {msg.attachment && (
                <div className="mb-3 rounded-xl overflow-hidden border-2 border-theme-border bg-theme-bg flex items-center justify-center">
                  {msg.attachment.length < 500 && msg.attachment.includes('.pdf') ? (
                    <div className="p-10 flex flex-col items-center">
                      <i className={`${iconPrefix} fa-file-pdf text-4xl text-retro-rose mb-2`}></i>
                      <span className="text-[9px] font-black uppercase text-theme-text/50">Dokumen Mutasi</span>
                    </div>
                  ) : (
                    <img src={`data:${msg.attachment.includes('base64') ? '' : 'image/jpeg;base64,'}${msg.attachment}`} className="max-w-full h-40 object-cover w-full" alt="Lampiran" />
                  )}
                </div>
              )}

              <div className="text-sm font-bold leading-relaxed break-words markdown-body">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({node, ...props}) => (
                      <div className="overflow-x-auto w-full my-4 rounded-xl border border-theme-border shadow-theme-sm">
                        <table className="w-full text-left border-collapse min-w-max" {...props} />
                      </div>
                    ),
                    thead: ({node, ...props}) => <thead className="bg-theme-bg/50 border-b-2 border-theme-border" {...props} />,
                    th: ({node, ...props}) => <th className="p-3 font-black uppercase text-[10px] tracking-wider text-theme-text" {...props} />,
                    td: ({node, ...props}) => <td className="p-3 border-b border-theme-border/20 text-xs" {...props} />,
                    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-black text-theme-text" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-2 ml-2 space-y-1" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal pl-5 mb-2 ml-2 space-y-1" {...props} />,
                    li: ({node, ...props}) => <li className="" {...props} />,
                    h1: ({node, ...props}) => <h1 className="text-xl font-black mb-2 mt-4" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-lg font-black mb-2 mt-3" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-md font-black mb-2 mt-2" {...props} />,
                    a: ({node, ...props}) => <a className="text-accent underline hover:opacity-80 transition-opacity" {...props} />,
                    code: ({node, className, children, ...props}) => {
                      const match = /language-(\w+)/.exec(className || '');
                      const inline = !className?.includes('language-');
                      return inline ? (
                        <code className="bg-theme-bg text-theme-text px-1 py-0.5 rounded border border-theme-border/20 text-xs font-mono" {...props}>
                          {children}
                        </code>
                      ) : (
                        <div className="bg-theme-bg border-2 border-theme-border rounded-xl p-3 my-2 overflow-x-auto text-xs font-mono">
                          <code className={className} {...props}>
                            {children}
                          </code>
                        </div>
                      )
                    },
                  }}
                >
                  {msg.content}
                </ReactMarkdown>
              </div>

              {msg.showManualInput && (
                <div className="mt-4 pt-4 border-t-2 border-theme-border/10 space-y-3">
                  <p className="text-[10px] font-black uppercase text-theme-text/50">
                    {t.language === 'en' ? 'Try manual input instead:' : 'Gunakan input manual sementara:'}
                  </p>
                  <button 
                    onClick={() => {
                      setManualData(prev => ({ ...prev, date: formatDateTimeInput(new Date()) }));
                      setIsManualOpen(true);
                    }}
                    className="w-full py-3 bg-theme-secondary text-theme-secondary-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center justify-center space-x-2"
                  >
                    <i className={`${iconPrefix} fa-pen-to-square`}></i>
                    <span>{t.chat.manual_entry}</span>
                  </button>
                </div>
              )}

              <span className={`text-[9px] font-mono font-black mt-3 block opacity-40 uppercase tracking-tighter ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start items-center space-x-3 animate-pulse">
            <div className="w-10 h-10 rounded-xl bg-retro-black flex items-center justify-center border-2 border-retro-black"><i className={`${iconPrefix} fa-robot text-xs text-white`}></i></div>
            <div className="bg-theme-card p-4 rounded-2xl border-2 border-theme-border flex space-x-2 shadow-theme-xs"><div className="w-2 h-2 bg-accent rounded-full animate-bounce"></div><div className="w-2 h-2 bg-accent rounded-full animate-bounce delay-150"></div><div className="w-2 h-2 bg-accent rounded-full animate-bounce delay-300"></div></div>
          </div>
        )}

        {/* AI Status Indicator inside scroll area to avoid covering input */}
        <AnimatePresence>
          {currentTool && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center space-x-3 px-6 py-3 bg-retro-black text-white border-2 border-theme-border rounded-2xl shadow-theme-sm mx-auto w-fit mt-4"
            >
              <div className="flex space-x-1.5">
                <motion.div
                  animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  className="w-2 h-2 rounded-full bg-accent"
                />
                <motion.div
                  animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 1, delay: 0.2 }}
                  className="w-2 h-2 rounded-full bg-accent"
                />
                <motion.div
                  animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 1, delay: 0.4 }}
                  className="w-2 h-2 rounded-full bg-accent"
                />
              </div>
              <span className="text-[11px] font-black uppercase tracking-widest">
                {t.language === 'en' 
                  ? `AI is ${currentTool.replace(/([A-Z])/g, ' $1').toLowerCase()}...` 
                  : `AI sedang ${currentTool.replace(/([A-Z])/g, ' $1').toLowerCase()}...`}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Input Section */}
      <div className="p-4 md:px-6 md:pb-6 bg-theme-bg/80 backdrop-blur-xl border-t-2 border-theme-border/50 z-30 shadow-[0_-10px_30px_rgba(0,0,0,0.03)] selection:bg-accent/20">
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar">
            {quickActions.map((action, i) => (
              <button
                key={i}
                onClick={() => handleQuickAction(action.data)}
                className="whitespace-nowrap px-4 py-2 bg-theme-card border-2 border-theme-border rounded-full text-[9px] font-black uppercase text-theme-text/60 hover:text-accent hover:border-accent transition-all shadow-theme-xs active:scale-95 flex items-center space-x-2"
              >
                {action.icon && (
                  action.icon.startsWith('fa-') || action.icon.startsWith('fas ') ? 
                    <i className={`${iconPrefix} ${action.icon}`}></i> : 
                    <span className="text-[12px]">{action.icon}</span>
                )}
                <span>{action.label}</span>
              </button>
            ))}
          </div>
          
          {selectedFile && (
            <div className="flex items-center space-x-3 p-3 bg-theme-card border-2 border-theme-border rounded-2xl animate-in slide-in-from-bottom-2">
               <div className="w-12 h-12 bg-theme-bg rounded-lg overflow-hidden border border-theme-border flex items-center justify-center">
                  {selectedFile.type.includes('pdf') ? (
                    <i className={`${iconPrefix} fa-file-pdf text-xl text-retro-rose`}></i>
                  ) : (
                    <img src={`data:${selectedFile.type};base64,${selectedFile.data}`} className="w-full h-full object-cover" alt="Preview" />
                  )}
               </div>
               <div className="flex-1 truncate">
                 <p className="text-[10px] font-black uppercase text-theme-text/50 truncate">{selectedFile.name}</p>
                 <p className="text-[9px] font-bold text-theme-text/40 uppercase">Siap dianallisis AI</p>
               </div>
               <button onClick={() => setSelectedFile(null)} className="text-retro-rose p-2"><i className={`${iconPrefix} fa-circle-xmark`}></i></button>
            </div>
          )}
          
          <div className="flex space-x-2">
            {/* Tombol Manual (+) Kembali */}
            <button onClick={() => { setManualData(prev => ({ ...prev, date: formatDateTimeInput(new Date()) })); setIsManualOpen(true); }} className="w-12 h-14 rounded-2xl bg-theme-secondary text-theme-secondary-text border-2 border-theme-border flex items-center justify-center shadow-theme-sm active:translate-x-1 active:translate-y-1 transition-all"><i className={`${iconPrefix} fa-plus`}></i></button>
            
            <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*,.pdf" className="hidden" />
            <button onClick={() => fileInputRef.current?.click()} className="w-12 h-14 rounded-2xl bg-theme-card border-2 border-theme-border flex items-center justify-center text-accent shadow-theme-sm active:translate-x-1 active:translate-y-1 transition-all"><i className={`${iconPrefix} fa-paperclip`}></i></button>
            
            <div className="flex-1 relative">
              <AnimatePresence>
                {inputText.length > 40 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 5, scale: 0.95 }}
                    className="absolute bottom-full mb-3 left-0 right-0 z-50 pointer-events-none"
                  >
                    <div className="bg-theme-card border-2 border-accent shadow-theme rounded-2xl p-4 max-h-[30vh] overflow-hidden relative">
                      <div className="absolute -bottom-2 left-8 w-4 h-4 bg-theme-card border-b-2 border-r-2 border-accent transform rotate-45"></div>
                      <p className="text-sm font-bold text-theme-text whitespace-pre-wrap break-words">
                        {inputText}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <textarea 
                ref={textareaRef}
                value={inputText} 
                onChange={(e) => setInputText(e.target.value)} 
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={t.chat.input_placeholder}
                className="w-full min-h-[3.5rem] max-h-48 bg-theme-card border-2 border-theme-border rounded-2xl px-4 pr-12 pt-4 text-sm font-bold shadow-theme-sm focus:outline-none resize-none custom-scrollbar transition-all text-theme-text"
                rows={1}
                style={{ height: inputText ? 'auto' : '3.5rem' }}
              />
              <button onClick={() => recognitionRef.current?.start()} className={`absolute right-3 top-4 ${isDictating ? 'text-retro-rose animate-pulse' : 'text-theme-text/40'}`}><i className={`${iconPrefix} ${isDictating ? 'fa-circle-dot' : 'fa-microphone'} text-xl`}></i></button>
            </div>
            <button onClick={handleSend} disabled={(!inputText.trim() && !selectedFile) || isTyping} className="w-12 h-14 rounded-2xl bg-accent text-accent-text border-2 border-theme-border flex items-center justify-center shadow-theme-sm active:translate-x-1 active:translate-y-1 transition-all disabled:opacity-50"><i className={`${iconPrefix} fa-paper-plane`}></i></button>
          </div>
          
          <button onClick={async () => {
            try { await Haptics.impact({ style: ImpactStyle.Heavy }); } catch(e){}
            onEnterLiveMode();
          }} className="w-full py-3.5 bg-theme-secondary border-2 border-theme-border rounded-2xl text-[11px] font-black uppercase tracking-widest text-theme-secondary-text flex items-center justify-center space-x-3 shadow-theme-sm active:translate-x-1.5 active:translate-y-1.5 transition-all">
            <div className="w-2.5 h-2.5 bg-accent rounded-full animate-pulse"></div>
            <span>{t.chat.voice_mode}</span>
          </button>
        </div>
      </div>

      {isManualOpen && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-sm rounded-[32px] p-7 space-y-5 border-2 border-theme-border shadow-theme-lg animate-in zoom-in-95">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-black uppercase text-theme-text">{t.chat.manual_entry}</h3>
              <button onClick={() => setIsManualOpen(false)} className="text-theme-text"><i className={`${iconPrefix} fa-xmark text-lg`}></i></button>
            </div>
            <div className="flex space-x-2 p-1 bg-theme-bg rounded-xl border-2 border-theme-border">
              {(['expense', 'income', 'transfer'] as const).map(type => (
                <button key={type} onClick={() => setManualData({...manualData, type})} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg ${manualData.type === type ? 'bg-accent text-accent-text' : 'text-theme-text/70'}`}>
                  {type === 'expense' ? (t.language === 'en' ? 'Expense' : 'Keluar') : type === 'income' ? (t.language === 'en' ? 'Income' : 'Masuk') : 'Transfer'}
                </button>
              ))}
            </div>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              <input type="text" value={manualData.description || ''} onChange={e => setManualData({...manualData, description: e.target.value})} placeholder="Keterangan..." className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
              <input type="text" value={formatValue(manualData.amount, t.language)} onChange={e => setManualData({...manualData, amount: unformatValue(e.target.value)})} placeholder={t.language === 'en' ? `Amount (e.g. 50000)` : `Nominal (cth. 50000)`} className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" />
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-theme-text/70 ml-1">Waktu & Tanggal</label>
                <input type="datetime-local" value={manualData.date || ''} onChange={e => setManualData({...manualData, date: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold uppercase text-theme-text" />
              </div>
              {manualData.type !== 'transfer' && (
                <select value={manualData.category || ''} onChange={e => setManualData({...manualData, category: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                  <option value="">{t.language === 'en' ? 'Select Category' : 'Pilih Kategori'}</option>
                  {currentCategories.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.parentId ? `\u00A0\u00A0└─ ${c.name}` : c.name}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-black uppercase text-theme-text/70 ml-1">{manualData.type === 'transfer' ? 'Akun Asal' : 'Pilih Akun'}</label>
                  <select value={manualData.accountId || ''} onChange={e => setManualData({...manualData, accountId: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                    {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.name}</option>)}
                  </select>
                </div>
                {manualData.type === 'transfer' && (
                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase text-theme-text/70 ml-1">Akun Tujuan</label>
                    <select value={manualData.targetAccountId || ''} onChange={e => setManualData({...manualData, targetAccountId: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                      {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
            <button onClick={handleManualSubmit} className="w-full py-5 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black text-sm uppercase shadow-theme">{t.common.save}</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatInterface;
