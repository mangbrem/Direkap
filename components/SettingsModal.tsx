
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppSettings, ThemeMode, Budget, Account, RecurringTransaction, Frequency, Category, AppLanguage, CurrencyConfig, Transaction } from '../types';
import { NEO_BRUTALIST_THEMES } from '../themes';
import { financeService } from '../services/financeService';
import { geminiService } from '../services/geminiService';
import { googleSheetsService } from '../services/googleSheetsService';
import { auth, db, authService } from '../services/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { translations } from '../translations';
import { DEFAULT_CATEGORIES, ADMIN_WHATSAPP_NUMBER } from '../constants';

interface SettingsModalProps {
  settings: AppSettings;
  accounts: Account[];
  transactions: Transaction[];
  recurringTransactions: RecurringTransaction[];
  initialTab?: 'profile' | 'accounts' | 'budget' | 'recurring' | 'categories' | 'integrations' | 'system' | 'help';
  deferredPrompt?: any;
  onSave: (settings: AppSettings) => Promise<void> | void;
  onUpdateAccounts: (accounts: Account[]) => Promise<void> | void;
  onInitiateReset: () => void;
  onOpenTutorial?: () => void;
  onClose: () => void;
  onLogout?: () => void;
  onStartTrial?: () => void;
  isInline?: boolean;
  iconPrefix?: string;
  subscriptionTier?: 'free' | 'pro';
  onUpgrade?: () => void;
  onSync?: () => void;
}

const SUPPORTED_CURRENCIES: CurrencyConfig[] = [
  { code: 'IDR', symbol: 'Rp', locale: 'id-ID' },
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'EUR', symbol: '€', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', locale: 'en-GB' },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP' },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG' },
];

const BACKUP_PROVIDERS = [
  { 
    id: 'gemini', 
    name: 'Google Gemini (Backup Key)', 
    url: '', 
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro']
  },
  { 
    id: 'groq', 
    name: 'Groq', 
    url: 'https://api.groq.com/openai/v1/chat/completions', 
    defaultModel: 'llama-3-8b-8192',
    models: ['llama-3-8b-8192', 'llama-3-70b-8192', 'mixtral-8x7b-32768', 'gemma-7b-it']
  },
  { 
    id: 'openrouter', 
    name: 'OpenRouter', 
    url: 'https://openrouter.ai/api/v1/chat/completions', 
    defaultModel: 'google/gemini-flash-1.5',
    models: ['google/gemini-flash-1.5', 'anthropic/claude-3.5-sonnet', 'meta-llama/llama-3-70b-instruct', 'mistralai/mistral-7b-instruct']
  },
  { 
    id: 'openai', 
    name: 'OpenAI', 
    url: 'https://api.openai.com/v1/chat/completions', 
    defaultModel: 'gpt-3.5-turbo',
    models: ['gpt-3.5-turbo', 'gpt-4o', 'gpt-4-turbo', 'gpt-4']
  },
  { 
    id: 'custom', 
    name: 'Custom / Proxy', 
    url: '', 
    defaultModel: '',
    models: []
  }
];

const DEFAULT_ICONS = [
  'fa-user', 'fa-user-ninja', 'fa-user-astronaut', 'fa-user-tie', 
  'fa-robot', 'fa-cat', 'fa-dog', 'fa-ghost', 'fa-dragon'
];

const SettingsModal: React.FC<SettingsModalProps> = ({ settings, accounts, transactions, recurringTransactions, initialTab = 'profile', deferredPrompt: externalDeferredPrompt, onSave, onUpdateAccounts, onInitiateReset, onOpenTutorial, onClose, onLogout, onStartTrial, isInline, iconPrefix = 'fa-solid', subscriptionTier = 'free', onUpgrade, onSync }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'accounts' | 'budget' | 'recurring' | 'categories' | 'integrations' | 'security' | 'system' | 'help'>(initialTab);
  
  const [accountToDelete, setAccountToDelete] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [recurringToDelete, setRecurringToDelete] = useState<string | null>(null);
  const [budgetToDelete, setBudgetToDelete] = useState<string | null>(null);

  const [name, setName] = useState(settings.userName);
  const [username, setUsername] = useState(settings.username || '');
  const [userEmail, setUserEmail] = useState(settings.userEmail || '');
  const [phoneNumber, setPhoneNumber] = useState(settings.phoneNumber || '');
  const [profileImage, setProfileImage] = useState(settings.profileImage || '');
  
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Password Management State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<boolean>(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  
  const expiryDaysLeft = useMemo(() => {
    if (!settings.subscriptionExpiry) return null;
    const expiryDate = new Date(settings.subscriptionExpiry);
    const now = new Date();
    const diffTime = expiryDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [settings.subscriptionExpiry]);

  const [isRepairing, setIsRepairing] = useState(false);
  const [repairResult, setRepairResult] = useState<{ success: boolean; count: number; msg?: string } | null>(null);

  const [promoCode, setPromoCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(settings.themeMode);
  const [language, setLanguage] = useState<AppLanguage>(settings.language || 'id');
  const t = translations[language];
  const [currency, setCurrency] = useState<CurrencyConfig>(settings.currency || SUPPORTED_CURRENCIES[0]);
  const [budgetResetDay, setBudgetResetDay] = useState(settings.budgetResetDay || 1);
  const [tempAccounts, setTempAccounts] = useState<Account[]>(accounts);
  const [modifiedAccountIds, setModifiedAccountIds] = useState<Set<string>>(new Set());
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [opnameAccount, setOpnameAccount] = useState<Account | null>(null);
  const [actualBalance, setActualBalance] = useState<string>('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'cash' | 'bank' | 'ewallet' | 'savings' | 'investment' | 'liability'>('bank');
  const [newAccBalance, setNewAccBalance] = useState('');

  // Debt Management State
  const [debtTypeOption, setDebtTypeOption] = useState<'installment' | 'manual'>('manual');
  const [debtPrincipal, setDebtPrincipal] = useState('');
  const [debtInterestRate, setDebtInterestRate] = useState('');
  const [debtInterestType, setDebtInterestType] = useState<'flat' | 'effective' | 'annuity'>('flat');
  const [debtTenor, setDebtTenor] = useState('');
  const [debtStartDate, setDebtStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [debtInstallmentAmount, setDebtInstallmentAmount] = useState('');

  const [budgets, setBudgets] = useState<Budget[]>(settings.budgets || []);
  const [newBudCat, setNewBudCat] = useState('');
  const [newBudLimit, setNewBudLimit] = useState('');
  const [isCustomBudget, setIsCustomBudget] = useState(false);
  const [customBudgetLabel, setCustomBudgetLabel] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [pendingRecurring, setPendingRecurring] = useState<RecurringTransaction[]>([]);

  const [recurringList, setRecurringList] = useState<RecurringTransaction[]>([]);
  const [recDesc, setRecDesc] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recFreq, setRecFreq] = useState<Frequency>('monthly');
  const [recType, setRecType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [recCat, setRecCat] = useState('');
  const [recAcc, setRecAcc] = useState(accounts[0]?.id || '');
  const [recTargetAcc, setRecTargetAcc] = useState(accounts[1]?.id || accounts[0]?.id || '');
  const [recDay, setRecDay] = useState(1); 
  const [recEndDate, setRecEndDate] = useState('');
  const [editingRecurring, setEditingRecurring] = useState<RecurringTransaction | null>(null);

  const formatValue = (val: string | number) => {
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
  const [isSavingRecurring, setIsSavingRecurring] = useState(false);

  const [tempCategories, setTempCategories] = useState<Category[]>(settings.categories || []);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryType, setNewCategoryType] = useState<'expense' | 'income'>('expense');
  const [newCategoryParentId, setNewCategoryParentId] = useState<string | undefined>(undefined);
  const [newCategoryIcon, setNewCategoryIcon] = useState<string | undefined>(undefined);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [backupProvider, setBackupProvider] = useState(settings.backupProvider || 'gemini');
  const [backupApiUrl, setBackupApiUrl] = useState(settings.backupApiUrl || '');
  const [backupApiKey, setBackupApiKey] = useState(settings.backupApiKey || '');
  const [backupModel, setBackupModel] = useState(settings.backupModel || '');
  const [useBackupAsPrimary, setUseBackupAsPrimary] = useState(settings.useBackupAsPrimary || false);
  const [hideHelpButton, setHideHelpButton] = useState(settings.hideHelpButton || false);
  const [accentColor, setAccentColor] = useState(settings.accentColor || '#6366f1');
  const [themeId, setThemeId] = useState(settings.themeId || 'retro-cream');
  const [fontFamily, setFontFamily] = useState(settings.fontFamily || 'sans');
  const [iconTheme, setIconTheme] = useState(settings.iconTheme || 'default');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{success: boolean, msg: string} | null>(null);



  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [sheetsSyncResult, setSheetsSyncResult] = useState<{success: boolean, msg: string} | null>(null);

  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] = useState<{success: boolean, msg: string} | null>(null);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(externalDeferredPrompt);
  const [showInstallBtn, setShowInstallBtn] = useState(!!externalDeferredPrompt);

  const [deletedAccountIds, setDeletedAccountIds] = useState<Set<string>>(new Set());
  const [deletedBudgetIds, setDeletedBudgetIds] = useState<Set<string>>(new Set());
  const [deletedCategoryIds, setDeletedCategoryIds] = useState<Set<string>>(new Set());
  const [deletedRecurringIds, setDeletedRecurringIds] = useState<Set<string>>(new Set());

  const [isTrimming, setIsTrimming] = useState(false);
  const [showHelp, setShowHelp] = useState<string | null>(null);

  const [isGeneratingTelegram, setIsGeneratingTelegram] = useState(false);
  const [telegramLink, setTelegramLink] = useState<string | null>(null);
  const [telegramChatId, setTelegramChatId] = useState(settings.telegramChatId || null);
  const [manualTelegramChatId, setManualTelegramChatId] = useState('');
  const [isSavingManualTelegram, setIsSavingManualTelegram] = useState(false);

  const HELP_CONTENT = useMemo(() => ({
    profile: { title: t.common.profile, desc: t.settings.settings_info.profile },
    accounts: { title: t.settings.accounts, desc: t.settings.settings_info.accounts },
    budget: { title: t.settings.budget, desc: t.settings.settings_info.budget },
    recurring: { title: t.settings.recurring, desc: t.settings.settings_info.recurring },
    categories: { title: t.settings.categories, desc: t.settings.settings_info.categories },
    integrations: { title: t.settings.integrations, desc: t.settings.settings_info.integrations },
    security: { title: t.settings.security, desc: t.settings.settings_info.security },
    system: { title: t.settings.system, desc: t.settings.settings_info.system },
    help: { 
      title: t.settings.help, 
      desc: t.language === 'en' 
        ? "Welcome to direkapin! Here's how to use the latest features:\n\n" +
          "• **Chat Agent**: Just type your transactions like 'Lunch 50k from BCA'. AI will handle the rest.\n" +
          "• **Manual Entry**: Click the '+' icon in chat for precise manual recording.\n" +
          "• **Live Voice**: Tap the microphone to talk directly with your financial assistant.\n" +
          "• **Google Sheets**: Sync your data to the cloud in the Integrations tab.\n" +
          "• **Personalization**: Change themes, fonts, and icons in the System tab.\n" +
          "• **Backup API**: Configure a secondary AI brain if the primary one is busy."
        : "Selamat datang di direkapin! Berikut cara menggunakan fitur terbaru kami:\n\n" +
          "• **Chat Agent**: Cukup ketik transaksi Anda seperti 'Makan siang 50rb pakai BCA'. AI akan membereskannya.\n" +
          "• **Catat Manual**: Klik ikon '+' di chat untuk pencatatan manual yang presisi.\n" +
          "• **Live Voice**: Tap mikrofon untuk berbicara langsung dengan asisten finansial Anda.\n" +
          "• **Google Sheets**: Sinkronkan data Anda ke cloud di tab Integrasi.\n" +
          "• **Personalisasi**: Ganti tema, font, dan ikon di tab Sistem.\n" +
          "• **Backup API**: Konfigurasi brain AI cadangan jika yang utama sedang sibuk."
    }
  }), [t]);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [trimMoment, setTrimMoment] = useState(0);
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);

  const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check if it's a video or gif
    const isVideo = file.type.startsWith('video/');
    const isGif = file.type === 'image/gif';
    const isLivePhoto = file.name.endsWith('.heic') || file.name.endsWith('.mov'); // Simple check

    if (isVideo) {
      const url = URL.createObjectURL(file);
      setVideoPreviewUrl(url);
      setPendingVideoFile(file);
      setIsTrimming(true);
      setTrimMoment(0);
      return;
    }

    const reader = new FileReader();
    reader.onload = (upload) => {
      const base64 = upload.target?.result as string;
      setProfileImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const [isCompressing, setIsCompressing] = useState(false);

  const finalizeVideoTrim = () => {
    if (videoPreviewUrl && videoRef.current) {
      setIsCompressing(true);
      const v = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = 150;
      canvas.height = 150;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsCompressing(false);
        return;
      }

      // Need to capture at 15fps or lower to save space
      const stream = canvas.captureStream(12); 
      let mimeType = 'video/webm';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/mp4'; // fallback for Safari
      }
      
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 150000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const reader = new FileReader();
        reader.onload = () => {
           setProfileImage(reader.result as string);
           setIsCompressing(false);
           setIsTrimming(false);
           setVideoPreviewUrl(null);
           setPendingVideoFile(null);
        };
        reader.readAsDataURL(blob);
      };

      v.pause();
      v.currentTime = trimMoment;
      recorder.start();

      let handle: number;
      const draw = () => {
        const size = Math.min(v.videoWidth, v.videoHeight);
        const x = (v.videoWidth - size) / 2;
        const y = (v.videoHeight - size) / 2;
        ctx.drawImage(v, x, y, size, size, 0, 0, 150, 150);
        handle = requestAnimationFrame(draw);
      };

      // Ensure we have user interaction permitted to play
      v.play().then(() => {
        draw();
        setTimeout(() => {
          v.pause();
          cancelAnimationFrame(handle);
          recorder.stop();
        }, 3000); // 3 seconds video profile
      }).catch(err => {
         console.error("Video play failed:", err);
         setIsCompressing(false);
      });
    } else if (videoPreviewUrl) {
      const finalUrl = `${videoPreviewUrl}#t=${trimMoment}`;
      setProfileImage(finalUrl); 
      setIsTrimming(false);
      setVideoPreviewUrl(null);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat(currency.locale, {
      style: 'currency',
      currency: currency.code,
      maximumFractionDigits: currency.code === 'IDR' ? 0 : 2
    }).format(val);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const profileImageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBudgets(prev => {
      if (prev.length === 0) return settings.budgets || [];
      const updated = prev.map(b => {
        const fresh = settings.budgets?.find(fb => fb.category === b.category);
        return fresh || b;
      });
      const existingCats = new Set(prev.map(b => b.category));
      const brandNew = (settings.budgets || []).filter(b => !existingCats.has(b.category) && !deletedBudgetIds.has(b.category));
      return [...updated, ...brandNew];
    });

    setTempCategories(prev => {
      if (prev.length === 0) return settings.categories || [];
      const updated = prev.map(c => {
        const fresh = settings.categories?.find(fc => fc.id === c.id);
        return fresh || c;
      });
      const existingIds = new Set(prev.map(c => c.id));
      const brandNew = (settings.categories || []).filter(c => !existingIds.has(c.id) && !deletedCategoryIds.has(c.id));
      return [...updated, ...brandNew];
    });

    setName(settings.userName);
    setUsername(settings.username || '');
    setUserEmail(settings.userEmail || '');
    setPhoneNumber(settings.phoneNumber || '');
    setProfileImage(settings.profileImage || '');
    setTheme(settings.themeMode);
    setLanguage(settings.language || 'id');
    setCurrency(settings.currency || SUPPORTED_CURRENCIES[0]);
    setBudgetResetDay(settings.budgetResetDay || 1);
    setBackupProvider(settings.backupProvider || 'gemini');
    setBackupApiUrl(settings.backupApiUrl || '');
    setBackupApiKey(settings.backupApiKey || '');
    setBackupModel(settings.backupModel || '');
    setUseBackupAsPrimary(settings.useBackupAsPrimary || false);
    setHideHelpButton(settings.hideHelpButton || false);
    setAccentColor(settings.accentColor || '#6366f1');
    setThemeId(settings.themeId || 'retro-cream');
    setFontFamily(settings.fontFamily || 'sans');
    setIconTheme(settings.iconTheme || 'default');
    setTelegramChatId(settings.telegramChatId || null);
  }, [settings]);

  useEffect(() => {
    setTempAccounts(prev => {
      // If tempAccounts is empty or it's the initial load
      if (prev.length === 0) return accounts;

      // Existing accounts to update
      const updated = prev.map(tempAcc => {
        const fresh = accounts.find(a => a.id === tempAcc.id);
        if (!fresh) return tempAcc;
        
        if (modifiedAccountIds.has(tempAcc.id) || editingAccount?.id === tempAcc.id || opnameAccount?.id === tempAcc.id) {
          return tempAcc;
        }
        return fresh;
      });

      // Find NEW accounts in props that aren't in local state and WEREN'T deleted in this session
      const existingIds = new Set(prev.map(a => a.id));
      const brandNewFromProps = accounts.filter(a => !existingIds.has(a.id) && !deletedAccountIds.has(a.id));

      return [...updated, ...brandNewFromProps];
    });
  }, [accounts, deletedAccountIds]);

  useEffect(() => {
    setRecurringList(prev => {
      if (prev.length === 0) return recurringTransactions;
      
      const updated = prev.map(item => {
        const fresh = recurringTransactions.find(r => r.id === item.id);
        return fresh || item;
      });

      const existingIds = new Set(prev.map(r => r.id));
      const brandNewFromProps = recurringTransactions.filter(r => !existingIds.has(r.id) && !deletedRecurringIds.has(r.id));

      return [...updated, ...brandNewFromProps];
    });
  }, [recurringTransactions, deletedRecurringIds]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    if (!deferredPrompt) {
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    }
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, [deferredPrompt]);

  useEffect(() => {
    if (externalDeferredPrompt) {
      setDeferredPrompt(externalDeferredPrompt);
      setShowInstallBtn(true);
    }
  }, [externalDeferredPrompt]);

  useEffect(() => {
    // Theme Preview Logic
    const root = window.document.documentElement;

    const hexToRgb = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `${r} ${g} ${b}`;
    };

    const setColors = (name: string, hex: string) => {
      const rgb = hexToRgb(hex);
      root.style.setProperty(`--color-${name}-rgb`, rgb);
      root.style.setProperty(`--color-${name}`, `rgb(${rgb})`);
    };

    const applyPreview = () => {
      // Apply Font
      const fonts = ['font-sans', 'font-serif', 'font-mono', 'font-playful', 'font-inter', 'font-jakarta', 'font-outfit'];
      root.classList.remove(...fonts);
      root.classList.add(`font-${fontFamily || 'sans'}`);

      // Apply Mode
      root.classList.remove('light', 'dark');
      const currentPalette = NEO_BRUTALIST_THEMES.find(t => t.id === themeId) || NEO_BRUTALIST_THEMES[0];
      const paletteIsDark = currentPalette.isDark;

      if (theme === 'system') {
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        root.classList.add(systemTheme);
      } else if (theme === 'dark') {
        root.classList.add('dark');
      } else if (theme === 'light') {
        if (paletteIsDark) root.classList.add('dark');
        else root.classList.add('light');
      }

      // Apply Colors
      setColors('accent', accentColor || '#6366f1');
      setColors('accent-text', currentPalette.accentText);
      setColors('bg', currentPalette.bg);
      setColors('secondary', currentPalette.secondary);
      setColors('secondary-text', currentPalette.secondaryText);
      setColors('text', currentPalette.text);
      setColors('card-bg', currentPalette.cardBg);
      setColors('border', currentPalette.border);
      setColors('shadow', currentPalette.shadow);
    };

    applyPreview();

    // Cleanup: Revert to original settings when modal closes or unmounts
    return () => {
      revertTheme();
    };
  }, [themeId, accentColor, theme, fontFamily, settings]);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowInstallBtn(false);
    }
    setDeferredPrompt(null);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword.length < 6) {
      setPasswordError(t.language === 'en' ? 'Password must be at least 6 characters' : 'Password minimal 6 karakter');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t.language === 'en' ? 'Passwords do not match' : 'Password tidak cocok');
      return;
    }

    try {
      setIsUpdatingPassword(true);
      await authService.updatePassword(newPassword);

      setPasswordSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error("Password update error:", err);
      setPasswordError(err.message || 'Failed to update password');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const expenseCategories = useMemo(() => Array.isArray(tempCategories) ? tempCategories.filter(c => c.type === 'expense') : [], [tempCategories]);
  const incomeCategories = useMemo(() => Array.isArray(tempCategories) ? tempCategories.filter(c => c.type === 'income') : [], [tempCategories]);

  useEffect(() => {
    if (!newBudCat && expenseCategories.length > 0) setNewBudCat(expenseCategories[0].name);
    
    const currentList = recType === 'income' ? incomeCategories : expenseCategories;
    if (recType !== 'transfer' && (!recCat || !currentList.some(c => c.name === recCat))) {
      if (currentList.length > 0) setRecCat(currentList[0].name);
    }
  }, [expenseCategories, incomeCategories, recType]);

  useEffect(() => {
    if (!recAcc && tempAccounts.length > 0) setRecAcc(tempAccounts[0].id);
    if (!recTargetAcc && tempAccounts.length > 0) {
      if (tempAccounts.length > 1) setRecTargetAcc(tempAccounts[1].id);
      else setRecTargetAcc(tempAccounts[0].id);
    }
  }, [tempAccounts]);

  useEffect(() => {
    if (username === settings.username || !username || username.length < 3) {
      setIsUsernameAvailable(null);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingUsername(true);
      try {
        const { isAvailable } = await financeService.checkUsernameAvailability(username);
        setIsUsernameAvailable(isAvailable);
      } catch (err) {
        setIsUsernameAvailable(null);
      } finally {
        setCheckingUsername(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [username, settings.username]);

  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);

  const handleFetchModels = async () => {
    if (!backupApiKey) return;
    setIsFetchingModels(true);
    try {
      const models = await geminiService.fetchAvailableModels(backupProvider, backupApiKey, backupApiUrl);
      if (models.length > 0) {
        setFetchedModels(models);
      }
    } catch (err) {
      console.error("Failed to fetch models", err);
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleProviderChange = (provId: string) => {
    setBackupProvider(provId);
    setFetchedModels([]); // Clear fetched models on provider change
    const p = BACKUP_PROVIDERS.find(x => x.id === provId);
    if (p && provId !== 'custom') {
      setBackupApiUrl(p.url);
      setBackupModel(p.defaultModel);
    }
  };

  const handleTestConnection = async () => {
    if (!backupApiKey) {
      setTestResult({ success: false, msg: "❌ API Key belum diisi." });
      return;
    }
    setIsTestingConnection(true);
    setTestResult(null);
    try {
      const isOk = await geminiService.testConnection(backupProvider, backupApiKey, backupModel, backupApiUrl);
      if (isOk) {
        // Also fetch models if connection is ok
        handleFetchModels();
      }
      setTestResult({
        success: isOk,
        msg: isOk ? "✅ Koneksi Sukses! Brain siap digunakan." : "❌ Koneksi Gagal. Cek Key / Model."
      });
    } catch (err) {
      setTestResult({ success: false, msg: "❌ Terjadi error saat tes." });
    } finally {
      setIsTestingConnection(false);
    }
  };



  const handleConnectSheets = () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    googleSheetsService.initAuth(auth.currentUser?.email || null, async (token, userInfo) => {
      setIsSyncingSheets(true);
      try {
        const spreadsheetId = await googleSheetsService.getOrCreateDatabase(token, settings.spreadsheetId);
        await onSave({
          ...settings,
          googleAccessToken: token,
          spreadsheetId: spreadsheetId,
          lastSync: new Date().toISOString()
        });
        setSheetsSyncResult({ success: true, msg: "✅ Google Sheets Terhubung!" });
      } catch (err: any) {
        setSheetsSyncResult({ success: false, msg: "❌ Gagal menghubungkan: " + err.message });
      } finally {
        setIsSyncingSheets(false);
      }
    });
  };

  const handleSyncNow = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    if (!settings.spreadsheetId) return;
    
    const syncWithToken = async (token: string) => {
      setIsSyncingSheets(true);
      try {
        await googleSheetsService.syncTransactions(token, settings.spreadsheetId!, transactions, accounts);
        await googleSheetsService.syncFullData(token, settings.spreadsheetId!, {
          accounts,
          budgets: settings.budgets,
          recurring: recurringList,
          categories: settings.categories
        });
        await onSave({
          ...settings,
          googleAccessToken: token,
          lastSync: new Date().toISOString()
        });
        setSheetsSyncResult({ success: true, msg: "✅ Sinkronisasi Berhasil!" });
      } catch (err: any) {
        const errMsg = err.message.toLowerCase();
        if (errMsg.includes('401') || errMsg.includes('auth') || errMsg.includes('unauthenticated') || errMsg.includes('credential')) {
          // Token expired or invalid, prompt re-auth
          googleSheetsService.initAuth(auth.currentUser?.email || null, async (newToken) => {
            await syncWithToken(newToken);
          });
        } else {
          setSheetsSyncResult({ success: false, msg: "❌ Gagal Sinkron: " + err.message });
        }
      } finally {
        setIsSyncingSheets(false);
      }
    };

    if (settings.googleAccessToken) {
      await syncWithToken(settings.googleAccessToken);
    } else {
      googleSheetsService.initAuth(auth.currentUser?.email || null, async (token) => {
        await syncWithToken(token);
      });
    }
  };

  const handlePullFromSheets = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    if (!settings.spreadsheetId) return;

    if (!window.confirm(t.language === 'en' ? 'Import all transactions from Google Sheets? Existing data in Firestore will NOT be deleted, but duplicates might occur if IDs are missing.' : 'Impor semua transaksi dari Google Sheets? Data di Firestore TIDAK akan dihapus, namun bisa terjadi duplikasi jika ID tidak ada.')) return;

    const pullWithToken = async (token: string) => {
      setIsSyncingSheets(true);
      try {
        const fetchedTransactions = await googleSheetsService.fetchAll(token, settings.spreadsheetId!);
        
        // Use batch to save to Firestore
        const successCount = await financeService.bulkImportTransactions(fetchedTransactions);
        
        setSheetsSyncResult({ success: true, msg: `✅ Berhasil mengimpor ${successCount} transaksi dari Sheets!` });
        onSync?.(); // Refresh data
      } catch (err: any) {
        const errMsg = err.message.toLowerCase();
        if (errMsg.includes('401') || errMsg.includes('auth') || errMsg.includes('unauthenticated') || errMsg.includes('credential')) {
          googleSheetsService.initAuth(auth.currentUser?.email || null, async (newToken) => {
            await pullWithToken(newToken);
          });
        } else {
          setSheetsSyncResult({ success: false, msg: "❌ Gagal Impor: " + err.message });
        }
      } finally {
        setIsSyncingSheets(false);
      }
    };

    if (settings.googleAccessToken) {
      await pullWithToken(settings.googleAccessToken);
    } else {
      googleSheetsService.initAuth(auth.currentUser?.email || null, async (token) => {
        await pullWithToken(token);
      });
    }
  };

  const handleDisconnectSheets = async () => {
    if (window.confirm(t.language === 'en' ? 'Disconnect Google Sheets? This will stop automatic syncing.' : 'Putuskan koneksi Google Sheets? Ini akan menghentikan sinkronisasi otomatis.')) {
      await onSave({
        ...settings,
        googleAccessToken: null,
        spreadsheetId: null,
        lastSync: null
      });
      setSheetsSyncResult({ success: true, msg: t.language === 'en' ? "Disconnected successfully" : "Koneksi diputuskan" });
    }
  };

  const handleDownloadCSV = () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    googleSheetsService.exportToCSV(transactions, accounts, settings?.categories || []);
  };

  const handleGenerateTelegramLink = async () => {
    if (!auth.currentUser) return;
    setIsGeneratingTelegram(true);
    try {
      const { url, error } = await authService.generateTelegramLink(auth.currentUser.uid);
      if (error) throw error;
      if (url) {
        setTelegramLink(url);
        window.open(url, '_blank');
      }
    } catch (err: any) {
      console.error("Failed to generate Telegram link:", err);
      alert("Gagal membuat link Telegram. Silakan coba lagi.");
    } finally {
      setIsGeneratingTelegram(false);
    }
  };

  const handleUnlinkTelegram = async () => {
    if (!auth.currentUser) return;
    if (!window.confirm("Putuskan koneksi Telegram? Anda tidak akan bisa mencatat transaksi via bot lagi.")) return;
    
    try {
      const { error } = await authService.unlinkTelegram(auth.currentUser.uid);
      if (error) throw error;
      setTelegramChatId(null);
      setTelegramLink(null);
    } catch (err: any) {
      console.error("Failed to unlink Telegram:", err);
    }
  };

  const handleManualLinkTelegram = async () => {
    if (!auth.currentUser || !manualTelegramChatId.trim()) return;
    setIsSavingManualTelegram(true);
    try {
      const { error } = await authService.linkTelegramManual(auth.currentUser.uid, manualTelegramChatId.trim());
      if (error) throw error;
      setTelegramChatId(manualTelegramChatId.trim());
      // Re-fetch profile settings to update UI
      if (settings && (settings as any).refresh) {
         (settings as any).refresh();
      }
      alert("Telegram berhasil terhubung secara manual!");
    } catch (err: any) {
      console.error("Failed manual link:", err);
      alert("Gagal menghubungkan secara manual. Silakan coba lagi.");
    } finally {
      setIsSavingManualTelegram(false);
    }
  };

  const revertTheme = () => {
    const root = window.document.documentElement;
    const fonts = ['font-sans', 'font-serif', 'font-mono', 'font-playful', 'font-inter', 'font-jakarta', 'font-outfit'];
    root.classList.remove(...fonts);
    root.classList.add(`font-${settings.fontFamily || 'sans'}`);

    root.classList.remove('light', 'dark');
    const originalPalette = NEO_BRUTALIST_THEMES.find(t => t.id === settings.themeId) || NEO_BRUTALIST_THEMES[0];
    
    if (settings.themeMode === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
    } else if (settings.themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      if (originalPalette.isDark) root.classList.add('dark');
      else root.classList.add('light');
    }

    const hexToRgb = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `${r} ${g} ${b}`;
    };

    const setColors = (name: string, hex: string) => {
      const rgb = hexToRgb(hex);
      root.style.setProperty(`--color-${name}-rgb`, rgb);
      root.style.setProperty(`--color-${name}`, `rgb(${rgb})`);
    };

    setColors('accent', settings.accentColor || originalPalette.accent);
    setColors('accent-text', originalPalette.accentText);
    setColors('bg', originalPalette.bg);
    setColors('secondary', originalPalette.secondary);
    setColors('secondary-text', originalPalette.secondaryText);
    setColors('text', originalPalette.text);
    setColors('card-bg', originalPalette.cardBg);
    setColors('border', originalPalette.border);
    setColors('shadow', originalPalette.shadow);
  };

  const handleRedeemPromoCode = async () => {
    if (!promoCode.trim() || isRedeeming) return;
    setIsRedeeming(true);
    setRedeemError(null);
    setRedeemSuccess(null);
    
    const { data, error } = await authService.redeemPromoCode(promoCode.trim());
    setIsRedeeming(false);
    
    if (error) {
      setRedeemError(error.message || 'Gagal mengklaim kode.');
    } else {
      setRedeemSuccess(data.message || 'Kode berhasil diklaim!');
      setPromoCode('');
      // Trigger a re-fetch of profile/applet data by mimicking a slight delay
      setTimeout(() => {
        window.location.reload();
      }, 2000);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      // If username changed and is not available, block save
      if (username !== settings.username && username && isUsernameAvailable === false) {
        throw new Error("Username sudah digunakan orang lain.");
      }

      // Check username change frequency for free users
      if (subscriptionTier === 'free' && username !== settings.username && settings.lastUsernameChange) {
        const lastChange = new Date(settings.lastUsernameChange);
        const now = new Date();
        const oneMonthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
        if (lastChange > oneMonthAgo) {
          throw new Error(t.language === 'en' ? "Free users can only change username once a month." : "Pengguna Free hanya bisa ganti username 1x sebulan.");
        }
      }

      // Check theme changes for free users
      if (subscriptionTier === 'free') {
        if (themeId !== settings.themeId || accentColor !== settings.accentColor || fontFamily !== settings.fontFamily) {
          throw new Error(t.language === 'en' ? "Theme personalization is only for Pro users." : "Personalisasi tema hanya untuk pengguna Pro.");
        }
      }

      // 1. Update accounts first so they exist for recurring transactions to reference
      await onUpdateAccounts(tempAccounts);

      // 2. Save pending recurring transactions
      for (const rec of pendingRecurring) {
        await financeService.saveRecurringTransaction(rec);
      }
      setPendingRecurring([]);

      // 3. Save other settings
      await onSave({ 
        ...settings, 
        userName: name,
        username,
        phoneNumber,
        userEmail,
        profileImage,
        themeMode: theme, 
        language,
        currency,
        budgetResetDay,
        budgets, 
        categories: tempCategories,
        backupProvider,
        backupApiUrl,
        backupApiKey,
        backupModel,
        useBackupAsPrimary,

        hideHelpButton,
        accentColor,
        themeId,
        fontFamily,
        iconTheme,
        subscriptionTier,
        lastUsernameChange: username !== settings.username ? new Date().toISOString() : settings.lastUsernameChange
      });
      onClose();
    } catch (err: any) {
      setSaveError(err.message || "Gagal menyimpan perubahan.");
    } finally {
      setIsSaving(false);
    }
  };

  const addAccount = () => {
    if (!newAccName.trim()) return;

    // Account limits for free users: 1 account per type
    if (subscriptionTier === 'free') {
      const existingOfType = tempAccounts.find(a => a.type === newAccType);
      if (existingOfType) {
        onUpgrade?.();
        return;
      }
    }

    const newAccId = crypto.randomUUID();
    let balance = parseFloat(newAccBalance) || 0;
    
    if (newAccType === 'liability') {
      if (debtTypeOption === 'installment') {
        const installment = parseFloat(debtInstallmentAmount) || 0;
        const tenor = parseInt(debtTenor) || 0;
        const principal = installment * tenor;
        balance = -principal;
        
        const newAcc: Account = { 
          id: newAccId, 
          name: newAccName, 
          type: newAccType, 
          balance,
          debtMetadata: {
            principal,
            interestRate: 0,
            interestType: 'flat',
            tenor,
            startDate: debtStartDate,
            installmentAmount: installment,
            remainingTenor: tenor,
            totalPaid: 0
          }
        };

        // Automatically create a recurring transaction for the debt
        if (installment > 0 && tenor > 0) {
          const startDate = debtStartDate ? new Date(debtStartDate) : new Date();
          const endDate = new Date(startDate);
          endDate.setMonth(endDate.getMonth() + tenor);

          // Find a default source account (not liability)
          const sourceAcc = tempAccounts.find(a => a.type !== 'liability') || accounts.find(a => a.type !== 'liability');

          const recurringDebt: RecurringTransaction = {
            id: crypto.randomUUID(),
            description: `${t.language === 'en' ? 'Debt Installment' : 'Cicilan Hutang'}: ${newAccName}`,
            amount: installment,
            frequency: 'monthly',
            category: t.language === 'en' ? 'Debt Payment' : 'Cicilan Hutang',
            accountId: sourceAcc?.id || '', 
            targetAccountId: newAcc.id,
            type: 'transfer',
            startDate: startDate.toISOString(),
            nextExecution: startDate.toISOString(),
            endDate: endDate.toISOString(),
            isActive: true,
            dayOfMonth: startDate.getDate()
          };
          
          setPendingRecurring([...pendingRecurring, recurringDebt]);
        }
        
        setTempAccounts([...tempAccounts, newAcc]);
      } else {
        // Manual Debt
        balance = -(parseFloat(newAccBalance) || 0);
        const newAcc: Account = { 
          id: newAccId, 
          name: newAccName, 
          type: newAccType, 
          balance 
        };
        setTempAccounts([...tempAccounts, newAcc]);
      }
    } else {
      const newAcc: Account = { 
        id: newAccId, 
        name: newAccName, 
        type: newAccType, 
        balance 
      };
      setTempAccounts([...tempAccounts, newAcc]);
    }

    setNewAccName(''); 
    setNewAccBalance('');
    setDebtTypeOption('manual');
    // Reset debt fields
    setDebtPrincipal('');
    setDebtInterestRate('');
    setDebtTenor('');
    setDebtInstallmentAmount('');
  };
  
  const handleRemoveAccount = (id: string) => {
    if (tempAccounts.length <= 1) return;
    
    // Check if this account has transaction history
    const hasTransactions = transactions.some(t => t.accountId === id || t.targetAccountId === id);
    
    if (accountToDelete === id) {
      setDeletedAccountIds(prev => new Set(prev).add(id));
      setTempAccounts(prev => prev.filter(a => a.id !== id));
      setPendingRecurring(prev => prev.filter(r => r.targetAccountId !== id));
      setAccountToDelete(null);
    } else {
      if (hasTransactions) {
        if (!window.confirm(t.language === 'en' 
          ? 'Warning: This account has transaction history. If you delete it, the transactions will remain but become "orphaned" (account unknown). Re-running data repair later might restore this account. Continue?' 
          : 'Peringatan: Akun ini memiliki riwayat transaksi. Jika dihapus, transaksi tersebut tetap ada namun akunnya menjadi tidak dikenal. Menjalankan "Perbaikan Data" nanti mungkin akan mengembalikan akun ini. Lanjutkan?')) {
          return;
        }
      }
      setAccountToDelete(id);
      setTimeout(() => setAccountToDelete(null), 3000);
    }
  };

  const handleRepairData = async () => {
    setIsRepairing(true);
    setRepairResult(null);
    try {
      const restoredCount = await financeService.repairCorruptedData();
      setRepairResult({ success: true, count: restoredCount });
      if (restoredCount > 0) {
        onSync?.(); // Refresh data if something changed
      }
    } catch (err: any) {
      setRepairResult({ success: false, count: 0, msg: err.message });
    } finally {
      setIsRepairing(false);
    }
  };

  const saveBudget = () => {
    if (!newBudLimit) return;
    const limit = parseFloat(newBudLimit);
    
    if (isCustomBudget) {
      if (!customBudgetLabel || selectedCategoryIds.length === 0) return;

      // Custom budget limit for free users: 1 custom budget
      if (subscriptionTier === 'free') {
        const customBudgets = budgets.filter(b => b.categoryIds && b.categoryIds.length > 0);
        if (customBudgets.length >= 1) {
          onUpgrade?.();
          return;
        }
      }

      setBudgets(prev => {
        const filtered = prev.filter(b => b.label !== customBudgetLabel && b.category !== customBudgetLabel);
        return [...filtered, { 
          id: 'bud_' + Date.now(),
          category: customBudgetLabel, 
          label: customBudgetLabel,
          limit,
          categoryIds: selectedCategoryIds
        }];
      });
      setCustomBudgetLabel('');
      setSelectedCategoryIds([]);
      setIsCustomBudget(false);
    } else {
      if (!newBudCat) return;

      // Normal budget limit for free users: 1 normal budget
      if (subscriptionTier === 'free') {
        const normalBudgets = budgets.filter(b => !b.categoryIds || b.categoryIds.length === 0);
        if (normalBudgets.length >= 1) {
          onUpgrade?.();
          return;
        }
      }

      setBudgets(prev => {
        const filtered = prev.filter(b => b.category !== newBudCat);
        return [...filtered, { category: newBudCat, limit }];
      });
    }
    setNewBudLimit('');
    setNewBudCat('');
  };

  const handleRemoveBudget = (cat: string) => {
    if (budgetToDelete === cat) {
      setDeletedBudgetIds(prev => new Set(prev).add(cat));
      setBudgets(prev => prev.filter(b => b.category !== cat));
      setBudgetToDelete(null);
    } else {
      setBudgetToDelete(cat);
      setTimeout(() => setBudgetToDelete(null), 3000);
    }
  };

  const addCategory = () => {
    if (!newCategoryName.trim()) return;
    
    if (editingCategory) {
      setTempCategories(prev => prev.map(c => c.id === editingCategory.id ? { 
        ...c, 
        name: newCategoryName, 
        type: newCategoryType, 
        parentId: newCategoryParentId, 
        icon: newCategoryIcon,
        coaCode: c.type !== newCategoryType ? undefined : c.coaCode 
      } : c));
      setEditingCategory(null);
    } else {
      if (tempCategories.some(c => c.name === newCategoryName && c.type === newCategoryType)) return;
      setTempCategories([...tempCategories, { 
        id: 'cat_' + Date.now(), 
        name: newCategoryName, 
        type: newCategoryType, 
        parentId: newCategoryParentId,
        icon: newCategoryIcon || (newCategoryType === 'income' ? 'fa-plus-circle' : 'fa-ellipsis-h')
      }]);
    }
    setNewCategoryName('');
    setNewCategoryParentId(undefined);
    setNewCategoryIcon(undefined);
  };
  
  const handleRemoveCategory = (id: string) => {
    if (categoryToDelete === id) {
      setDeletedCategoryIds(prev => new Set(prev).add(id));
      setTempCategories(prev => prev.filter(c => c.id !== id && c.parentId !== id));
      setCategoryToDelete(null);
    } else {
      setCategoryToDelete(id);
      setTimeout(() => setCategoryToDelete(null), 3000);
    }
  };

  const handleResetCategories = () => {
    if (window.confirm(t.language === 'en' ? 'Reset all categories to default? This will not delete your transactions, but categories might need re-assignment.' : 'Reset semua kategori ke default? Ini tidak akan menghapus transaksi, tapi kategori mungkin perlu disesuaikan kembali.')) {
      setTempCategories(DEFAULT_CATEGORIES);
    }
  };

  const addRecurring = async () => {
    if (!recDesc || !recAmount || (recType !== 'transfer' && !recCat) || !recAcc) {
      alert("Harap lengkapi Keterangan, Nominal, Akun, dan Kategori.");
      return;
    }
    
    setIsSavingRecurring(true);
    try {
      // Recurring transaction limits for free users: 1 per type
      if (subscriptionTier === 'free' && !editingRecurring) {
        const existingOfType = recurringList.find(r => r.type === recType);
        if (existingOfType) {
          onUpgrade?.();
          setIsSavingRecurring(false);
          return;
        }
      }

      const newItem: RecurringTransaction = {
        id: editingRecurring?.id || 'rec_' + Date.now(),
        description: recDesc,
        amount: parseFloat(unformatValue(recAmount)),
        frequency: recFreq,
        category: recType === 'transfer' ? 'Transfer' : recCat,
        accountId: recAcc,
        targetAccountId: recType === 'transfer' ? recTargetAcc : undefined,
        type: recType,
        startDate: new Date().toISOString(),
        nextExecution: new Date().toISOString(),
        endDate: recEndDate || undefined,
        isActive: true,
        dayOfMonth: recFreq === 'monthly' ? recDay : undefined,
        dayOfWeek: recFreq === 'weekly' ? recDay : undefined
      };
      await financeService.saveRecurringTransaction(newItem);
      const freshList = await financeService.getRecurringTransactions();
      setRecurringList(freshList);
      
      // Reset form
      setRecDesc(''); 
      setRecAmount(''); 
      setRecEndDate('');
      setEditingRecurring(null);
    } catch (e) {
      alert("Gagal menyimpan transaksi rutin.");
    } finally {
      setIsSavingRecurring(false);
    }
  };

  const handleRemoveRecurring = async (id: string) => {
    if (recurringToDelete === id) {
      setDeletedRecurringIds(prev => new Set(prev).add(id));
      await financeService.removeRecurringTransaction(id);
      setRecurringList(prev => prev.filter(r => r.id !== id));
      setRecurringToDelete(null);
    } else {
      setRecurringToDelete(id);
      setTimeout(() => setRecurringToDelete(null), 3000);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        await financeService.importBackup(file);
        window.location.reload();
      } catch (err) { }
    }
  };

  const handleReconcile = async () => {
    setIsReconciling(true);
    setReconcileResult(null);
    try {
      const res = await financeService.reconcileAllBalances();
      setReconcileResult(res);
    } catch (err: any) {
      setReconcileResult({ success: false, msg: err.message });
    } finally {
      setIsReconciling(false);
    }
  };

  return (
    <div className={isInline ? "h-full flex flex-col bg-theme-bg overflow-hidden" : "fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-0 sm:p-4 animate-in fade-in"}>
      <div className={isInline ? "flex-1 flex flex-col md:flex-row overflow-hidden relative" : "bg-theme-card w-full max-w-6xl h-full sm:h-auto sm:max-h-[95vh] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row border-2 border-theme-border relative"}>
        {/* Mobile Close Button (Floating) */}
        {!isInline && (
          <button 
            onClick={() => {
              revertTheme();
              onClose();
            }}
            className="md:hidden absolute top-4 right-4 z-[160] w-10 h-10 bg-retro-rose border-2 border-retro-black rounded-xl text-white shadow-theme active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
          >
            <i className={`${iconPrefix} fa-xmark`}></i>
          </button>
        )}
        {/* Sidebar Navigation */}
        <div className="w-full md:w-64 lg:w-72 bg-theme-secondary border-b-2 md:border-b-0 md:border-r-2 border-theme-border flex flex-col shrink-0 transition-all">
          <div className="flex-1 overflow-x-auto md:overflow-y-auto p-2 md:p-4 flex md:flex-col space-x-2 md:space-x-0 md:space-y-2 scrollbar-hide">
            {[ 
              { id: 'profile', icon: 'fa-user-circle', label: t.common.profile, color: 'bg-accent' }, 
              { id: 'accounts', icon: 'fa-wallet', label: t.common.accounts, color: 'bg-theme-secondary' },
              { id: 'budget', icon: 'fa-bullseye', label: t.common.budget, color: 'bg-accent' }, 
              { id: 'recurring', icon: 'fa-clock', label: t.common.recurring, color: 'bg-theme-secondary' }, 
              { id: 'categories', icon: 'fa-tags', label: t.common.categories, color: 'bg-accent' }, 
              { id: 'integrations', icon: 'fa-link', label: t.language === 'en' ? 'Integrations' : 'Integrasi', color: 'bg-theme-secondary' },
              { id: 'security', icon: 'fa-shield-halved', label: t.common.security, color: 'bg-accent' },
              { id: 'system', icon: 'fa-gears', label: t.common.system, color: 'bg-theme-text' },
              { id: 'help', icon: 'fa-circle-question', label: t.common.help, color: 'bg-theme-secondary' } 
            ].map(tab => (
              <button 
                key={tab.id} 
                type="button" 
                onClick={() => setActiveTab(tab.id as any)} 
                className={`p-2 md:p-3 md:px-4 rounded-2xl text-[10px] md:text-xs font-black uppercase whitespace-nowrap transition-all flex items-center group shrink-0 border-2 border-theme-border ${activeTab === tab.id ? 'bg-theme-card text-theme-text shadow-theme-sm px-4 md:translate-x-2' : 'bg-theme-bg/50 text-theme-text/60 hover:bg-theme-card/10 hover:shadow-theme-xs'}`}
                title={tab.label}
              >
                <div className={`w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center transition-transform group-hover:rotate-6 shrink-0 ${activeTab === tab.id ? tab.color + ' text-accent-text shadow-theme-xs' : 'bg-theme-card/50 text-theme-text/70'}`}>
                  <i className={`${iconPrefix} ${tab.icon} text-xs md:text-sm`}></i>
                </div>
                {/* Mobile: Only show when active. Desktop: Always show */}
                <div className="hidden md:block ml-3 truncate transition-all text-left w-full">
                  {tab.label}
                </div>
                <div className="block md:hidden">
                  <AnimatePresence mode="wait">
                    {activeTab === tab.id && (
                      <motion.span
                        initial={{ width: 0, opacity: 0, marginLeft: 0 }}
                        animate={{ width: 'auto', opacity: 1, marginLeft: 12 }}
                        exit={{ width: 0, opacity: 0, marginLeft: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden text-[10px] block"
                      >
                        {tab.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </button>
            ))}
          </div>

          {!isInline && (
            <div className="hidden md:block p-6 border-t-2 border-theme-border">
              <button 
                type="button" 
                onClick={() => {
                  revertTheme();
                  onClose();
                }} 
                className="w-full py-4 rounded-2xl bg-theme-card border-2 border-theme-border flex items-center justify-center space-x-3 font-black uppercase text-xs shadow-theme-sm hover:bg-retro-rose hover:text-white transition-all"
              >
                <i className={`${iconPrefix} fa-arrow-left`}></i>
                <span>{t.common.back}</span>
              </button>
            </div>
          )}
        </div>

        {/* Content Area Wrapper */}
        <div className="flex-1 flex flex-col overflow-hidden bg-theme-bg">
          {/* Help Modal */}
      <AnimatePresence>
        {showHelp && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowHelp(null)}>
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-theme-card border-2 border-theme-border rounded-2xl p-6 max-w-sm w-full shadow-theme-lg relative"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-accent-text border-2 border-theme-border shadow-theme-xs">
                  <i className={`${iconPrefix} fa-circle-info`}></i>
                </div>
                <h3 className="text-xl font-black uppercase italic tracking-tighter text-theme-text">
                  {HELP_CONTENT[showHelp as keyof typeof HELP_CONTENT]?.title || 'Informasi'}
                </h3>
              </div>
              <p className="text-xs font-bold leading-relaxed text-theme-text/70 mb-6">
                {HELP_CONTENT[showHelp as keyof typeof HELP_CONTENT]?.desc || 'Penjelasan belum tersedia.'}
              </p>
              <button 
                onClick={() => setShowHelp(null)}
                className="w-full py-3 bg-theme-bg border-2 border-theme-border rounded-xl font-black uppercase text-xs text-theme-text shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                {t.common.done || 'Mengerti'}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 space-y-8 lg:space-y-12 custom-scrollbar pb-32">

      {activeTab === 'profile' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-accent border-2 border-theme-border flex items-center justify-center text-accent-text shadow-theme-xs">
                    <i className={`${iconPrefix} fa-user-circle text-lg`}></i>
                  </div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.profile}</h3>
                    <button 
                      onClick={() => setShowHelp(showHelp === 'profile' ? null : 'profile')}
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'profile' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                    >
                      <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                    </button>
                  </div>
                </div>

              <section className="flex flex-col items-center space-y-4 pb-4 bg-theme-card/30 p-6 rounded-[2rem] border-2 border-dashed border-theme-border/20">
                <div className="relative group">
                <div className={`w-24 h-24 rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme flex items-center justify-center overflow-hidden ${subscriptionTier === 'pro' ? 'border-retro-yellow' : ''}`}>
                  {profileImage.startsWith('fa-') ? (
                    <i className={`${iconPrefix} ${profileImage} text-4xl text-accent`}></i>
                  ) : profileImage.includes('video') || profileImage.endsWith('.mp4') || profileImage.endsWith('.webm') ? (
                    <video src={profileImage} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                  ) : profileImage ? (
                    <img src={profileImage} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <i className={`${iconPrefix} fa-user text-4xl text-theme-text/30`}></i>
                  )}
                </div>
                <button 
                  type="button"
                  onClick={() => profileImageInputRef.current?.click()}
                  className="absolute -bottom-2 -right-2 w-10 h-10 bg-theme-secondary border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-sm hover:scale-110 transition-transform text-theme-secondary-text"
                >
                  <i className={`${iconPrefix} fa-camera text-xs`}></i>
                </button>
                  <input 
                    type="file" 
                    ref={profileImageInputRef} 
                    onChange={handleProfileImageUpload} 
                    className="hidden" 
                    accept="image/*,video/*" 
                  />
                </div>
                
                {/* Video Trimming Modal */}
                <AnimatePresence>
                  {isTrimming && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-[300] bg-retro-black/80 backdrop-blur-md flex items-center justify-center p-4"
                    >
                      <motion.div 
                        initial={{ scale: 0.9, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        className="bg-theme-card border-8 border-theme-border rounded-[40px] p-8 max-w-md w-full shadow-theme-lg space-y-6"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-xl font-black uppercase italic tracking-tighter text-theme-text">Trim Video (3s)</h3>
                          <div className="px-3 py-1 bg-retro-yellow border-2 border-retro-black rounded-lg text-[10px] font-black uppercase text-retro-black">PRO FEATURE</div>
                        </div>
                        
                        <div className="aspect-square bg-retro-black rounded-2xl overflow-hidden border-2 border-retro-black shadow-theme-lg relative">
                          <video 
                            ref={videoRef}
                            src={videoPreviewUrl || ''} 
                            autoPlay 
                            loop 
                            muted 
                            className="w-full h-full object-cover"
                            onLoadedMetadata={(e) => {
                              const v = e.currentTarget;
                              if (v.duration > 3) {
                                v.ontimeupdate = () => {
                                  if (v.currentTime >= trimMoment + 3) v.currentTime = trimMoment;
                                };
                              }
                            }}
                          />
                          <div className="absolute bottom-4 left-4 right-4 bg-black/60 backdrop-blur-md p-3 rounded-xl border border-white/20">
                            <label className="text-[8px] font-black text-white uppercase mb-1 block">Pilih Moment (Start Time)</label>
                            <input 
                              type="range" 
                              min="0" 
                              max={videoRef.current ? Math.max(0, videoRef.current.duration - 3) : 0} 
                              step="0.1"
                              value={trimMoment}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setTrimMoment(val);
                                if (videoRef.current) videoRef.current.currentTime = val;
                              }}
                              className="w-full accent-retro-yellow"
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                            {t.language === 'en' 
                              ? "Videos will be automatically trimmed to the first 3 seconds for optimal performance." 
                              : "Video akan dipotong otomatis ke 3 detik pertama untuk performa terbaik."}
                          </p>
                          <div className="flex gap-4">
                            <button 
                              type="button"
                              onClick={() => { setIsTrimming(false); setVideoPreviewUrl(null); }}
                              className="flex-1 py-4 border-2 border-theme-border rounded-2xl text-xs font-black uppercase hover:bg-theme-secondary/20 transition-all text-theme-text"
                            >
                              {t.common.cancel}
                            </button>
                            <button 
                              type="button"
                              onClick={finalizeVideoTrim}
                              disabled={isCompressing}
                              className={`flex-1 py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl text-xs font-black uppercase transition-all ${isCompressing ? 'opacity-50 cursor-not-allowed' : 'shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
                            >
                              {isCompressing ? "Memproses..." : t.common.save}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
                
                <div className="w-full space-y-2">
                  <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest text-center block">{t.settings.profile_image}</label>
                  <div className="flex flex-wrap justify-center gap-2">
                    {DEFAULT_ICONS.map(icon => (
                      <button 
                        key={icon}
                        type="button"
                        onClick={() => setProfileImage(icon)}
                        className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all ${profileImage === icon ? 'bg-accent text-accent-text border-theme-border shadow-theme-sm' : 'bg-theme-card border-theme-border/20 text-theme-text/40 hover:border-theme-border'}`}
                      >
                        <i className={`${iconPrefix} ${icon} text-xs`}></i>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.display_name}</label>
                    <input type="text" value={name || ''} onChange={e => setName(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-2xl p-3 text-xs font-bold text-theme-text" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.username}</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={username || ''} 
                        onChange={e => setUsername(e.target.value.replace(/[^a-z0-9_]/g, '').toLowerCase())} 
                        placeholder="@username" 
                        className={`w-full bg-theme-bg border-2 border-theme-border rounded-2xl p-3 text-xs font-bold text-theme-text pr-10 ${isUsernameAvailable === true ? 'border-emerald-500' : isUsernameAvailable === false ? 'border-rose-500' : ''}`} 
                      />
                      <p className="text-[7px] font-bold text-theme-text/40 ml-1 uppercase mt-1">Gunakan huruf kecil, angka, dan underscore (_) saja</p>
                      <div className="absolute right-3 top-3">
                        {checkingUsername ? (
                          <i className={`${iconPrefix} fa-spinner fa-spin text-theme-text/70`}></i>
                        ) : isUsernameAvailable === true ? (
                          <i className={`${iconPrefix} fa-circle-check text-emerald-500`}></i>
                        ) : isUsernameAvailable === false ? (
                          <i className={`${iconPrefix} fa-circle-xmark text-rose-500`}></i>
                        ) : null}
                      </div>
                    </div>
                    {username.length > 0 && username.length < 3 && <p className="text-[8px] font-bold text-theme-text/70 ml-1 uppercase">Minimal 3 karakter</p>}
                    {isUsernameAvailable === false && <p className="text-[8px] font-bold text-rose-500 ml-1 uppercase">Username sudah dipakai</p>}
                    {isUsernameAvailable === true && <p className="text-[8px] font-bold text-emerald-500 ml-1 uppercase">Username tersedia!</p>}
                    {username === settings.username && username && <p className="text-[8px] font-bold text-theme-text/70 ml-1 uppercase">Ini username kamu saat ini</p>}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.email}</label>
                  <div className="relative">
                    <input type="email" value={userEmail || ''} onChange={e => setUserEmail(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-2xl p-3 text-xs font-bold text-theme-text pr-20" />
                    <div className="absolute right-3 top-2.5 flex items-center bg-emerald-100 text-emerald-600 px-2 py-1 rounded-lg border border-emerald-200">
                      <i className={`${iconPrefix} fa-circle-check text-[10px] mr-1.5`}></i>
                      <span className="text-[8px] font-black uppercase">Verified</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.phone}</label>
                  <div className="relative">
                    <input type="tel" value={phoneNumber || ''} onChange={e => setPhoneNumber(e.target.value)} placeholder="+62..." className="w-full bg-theme-bg border-2 border-theme-border rounded-2xl p-3 text-xs font-bold text-theme-text" />
                    <button className="absolute right-3 top-2.5 text-[8px] font-black uppercase bg-accent text-accent-text px-3 py-1.5 rounded-lg border-2 border-theme-border shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all">Update</button>
                  </div>
                </div>
              </section>

              <div className="pt-8 border-t-2 border-dashed border-theme-border/20 space-y-4">
                {/* Pro Status Box */}
                {subscriptionTier === 'pro' && (
                  <div className={`border-2 border-dashed rounded-[2.5rem] p-6 text-center space-y-3 mb-6 transition-all ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'bg-amber-50 border-amber-400' : 'bg-retro-yellow/20 border-retro-yellow'}`}>
                    <div className={`w-12 h-12 rounded-2xl border-2 border-theme-border flex items-center justify-center mx-auto shadow-theme-sm mb-2 ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'bg-amber-400' : 'bg-retro-yellow'}`}>
                       <i className={`${iconPrefix} fa-crown ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'text-white animate-pulse' : 'text-retro-black'}`}></i>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-center space-x-2">
                        <h4 className="text-sm font-black uppercase text-theme-text">{t.language === 'en' ? 'Pro Status: ' : 'Status Pro: '}</h4>
                        <span className={`px-2 py-0.5 rounded-lg border text-[8px] font-black uppercase ${settings.subscriptionStatus === 'expired' ? 'bg-retro-rose/10 text-retro-rose border-retro-rose/20' : 'bg-emerald-100 text-emerald-600 border-emerald-200'}`}>
                          {settings.subscriptionStatus === 'expired' ? (t.language === 'en' ? 'Expired' : 'Kedaluwarsa') : (t.language === 'en' ? 'Active' : 'Aktif')}
                        </span>
                      </div>
                      {settings.subscriptionExpiry && (
                        <div className="bg-theme-bg border-2 border-theme-border rounded-xl py-3 px-4 shadow-theme-xs inline-block mt-2">
                          <p className="text-xs font-black text-theme-text uppercase">
                            {t.language === 'en' ? 'Remaining: ' : 'Sisa Waktu: '}
                            <span className={expiryDaysLeft && expiryDaysLeft <= 3 ? 'text-rose-500' : 'text-retro-yellow'}>
                              {expiryDaysLeft !== null ? `${expiryDaysLeft} ${t.language === 'en' ? 'Days' : 'Hari'}` : 'N/A'}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>
                    
                    {settings.subscriptionExpiry && (
                      <p className="text-[9px] font-bold text-theme-text/60 uppercase mt-2">
                         {t.language === 'en' ? 'Ends on: ' : 'Berlaku hingga: '} {new Date(settings.subscriptionExpiry).toLocaleDateString(settings.currency.locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    )}

                    {settings.manualPaymentStatus === 'pending_verification' ? (
                      <div className="space-y-2 mt-4">
                        <button 
                          disabled
                          className="w-full py-3 bg-amber-50 text-amber-600 border-2 border-amber-200 rounded-2xl text-[10px] font-black uppercase cursor-not-allowed flex items-center justify-center space-x-2"
                        >
                          <i className={`${iconPrefix} fa-spinner fa-spin`}></i>
                          <span>{t.language === 'en' ? 'Verifying Payment...' : 'Sedang Diverifikasi...'}</span>
                        </button>
                        <button
                          onClick={() => {
                            const message = t.language === 'en'
                              ? `Hello Admin, I want to ask about my manual payment (Rp ${settings.manualPaymentAmount?.toLocaleString('id-ID')}) for Direkapin app. Has it been verified? My Email: ${settings.userEmail}`
                              : `Halo Admin, saya ingin menanyakan status verifikasi pembayaran saya sebesar Rp ${settings.manualPaymentAmount?.toLocaleString('id-ID')} untuk aplikasi Direkapin. Email: ${settings.userEmail}`;
                            window.open(`https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
                          }}
                          className="w-full py-3 bg-white text-emerald-600 border-2 border-emerald-200 rounded-2xl text-[10px] font-black uppercase shadow-theme-xs hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all flex items-center justify-center space-x-2"
                        >
                          <i className="fa-brands fa-whatsapp text-sm"></i>
                          <span>{t.language === 'en' ? 'Contact Admin' : 'Hubungi Admin'}</span>
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={onUpgrade}
                        className="w-full mt-4 py-3 bg-accent text-accent-text border-2 border-theme-border rounded-2xl text-[10px] font-black uppercase shadow-theme-sm hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all flex items-center justify-center space-x-2"
                      >
                        <i className={`${iconPrefix} fa-arrows-rotate`}></i>
                        <span>{t.language === 'en' ? 'Extend Subscription' : 'Tambah Durasi Langganan'}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Referral Code Display */}
                <div className="bg-theme-bg border-2 border-dashed border-theme-border rounded-[2.5rem] p-6 text-center space-y-4 mb-6">
                  <div className="w-12 h-12 bg-accent/20 rounded-2xl border-2 border-accent flex items-center justify-center mx-auto text-accent shadow-theme-xs">
                    <i className={`${iconPrefix} fa-gift text-lg`}></i>
                  </div>
                  <div>
                    <h4 className="text-sm font-black uppercase text-theme-text">
                      {t.language === 'en' ? "Referral Program" : "Program Referral"}
                    </h4>
                    <p className="text-[10px] font-bold text-theme-text/60 uppercase">
                      {t.language === 'en' ? "Share this code to get an extra 7 days Pro per friend!" : "Bagikan kode ini untuk dapat tambahan Pro 7 hari per teman!"}
                    </p>
                  </div>
                  <div className="flex gap-2 justify-center items-center">
                    <div className="px-4 py-3 bg-theme-secondary/20 rounded-xl border-2 border-theme-border text-xs font-black tracking-widest uppercase truncate max-w-[200px]">
                       {settings.referralCode || 'N/A'}
                    </div>
                    {settings.referralCode && (
                      <button 
                        onClick={() => {
                          const referralLink = `https://direkapin-340875881215.asia-southeast1.run.app/?r=${settings.referralCode}`;
                          navigator.clipboard.writeText(referralLink);
                          setRedeemSuccess(t.language === 'en' ? "Link copied!" : "Link disalin!");
                          setTimeout(() => setRedeemSuccess(null), 3000);
                        }} 
                        className="h-12 px-4 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none hover:bg-theme-secondary transition-all shrink-0 gap-2"
                      >
                        <i className={`${iconPrefix} fa-share-nodes`}></i>
                        <span className="text-[10px] font-black uppercase hidden sm:inline">Share Link</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] font-bold text-theme-text/80 uppercase">
                    {t.language === 'en' ? "Total Referrals:" : "Total Teman Diundang:"} {settings.totalReferrals || 0} / 52
                  </p>
                </div>

                {/* Redeem Promo */}
                {!settings.hasRedeemedTrial && (
                  <div className="bg-retro-yellow/20 border-2 border-dashed border-retro-yellow rounded-[2.5rem] p-6 text-center space-y-4 mb-6">
                    <div className="w-12 h-12 bg-retro-yellow rounded-2xl border-2 border-theme-border flex items-center justify-center mx-auto shadow-theme-sm">
                      <i className={`${iconPrefix} fa-ticket text-retro-black`}></i>
                    </div>
                    <div>
                      <h4 className="text-sm font-black uppercase text-theme-text">
                        {t.language === 'en' ? "Redeem Code" : "Klaim Kode"}
                      </h4>
                      <p className="text-[10px] font-bold text-theme-text/60 uppercase">
                        {t.language === 'en' ? "Enter a promo or referral code for 7 days Pro." : "Masukkan kode promo/referral temanmu untuk trial Pro 7 Hari."}
                      </p>
                    </div>
                    
                    {redeemSuccess && (
                      <div className="p-3 bg-emerald-100 text-emerald-800 border-2 border-emerald-300 rounded-xl text-xs font-bold">
                        {redeemSuccess}
                      </div>
                    )}
                    {redeemError && (
                      <div className="p-3 bg-rose-100 text-rose-800 border-2 border-rose-300 rounded-xl text-xs font-bold">
                        {redeemError}
                      </div>
                    )}

                    <div className="flex flex-col gap-2">
                       <input 
                         type="text" 
                         value={promoCode} 
                         onChange={e => setPromoCode(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''))}
                         placeholder="Masukan Kode..." 
                         className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-center uppercase tracking-widest text-theme-text" 
                         disabled={isRedeeming || !!redeemSuccess}
                       />
                       <button 
                         onClick={handleRedeemPromoCode}
                         disabled={isRedeeming || !!redeemSuccess || !promoCode.trim()}
                         className="w-full py-3 bg-retro-yellow text-retro-black border-2 border-theme-border rounded-xl font-black text-[10px] uppercase tracking-widest shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all disabled:opacity-50"
                       >
                         {isRedeeming ? 'Memproses...' : (t.language === 'en' ? "Claim Bonus" : "Klaim Bonus")}
                       </button>
                    </div>
                  </div>
                )}

                <div className="text-center">
                  <p className="text-[10px] font-black text-theme-text/70 uppercase tracking-[2px] mb-4">{t.settings.session_security}</p>
                  <button 
                    onClick={onLogout} 
                    className="w-full py-4 bg-theme-card hover:bg-rose-50 text-retro-rose border-2 border-theme-border rounded-[2.5rem] font-black text-xs uppercase tracking-widest shadow-theme-rose hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:bg-retro-rose active:text-white transition-all flex items-center justify-center space-x-3"
                  >
                    <i className={`${iconPrefix} fa-power-off text-lg`}></i>
                    <span>{t.common.logout}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'accounts' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500 border-2 border-theme-border flex items-center justify-center text-white shadow-theme-xs">
                  <i className={`${iconPrefix} fa-wallet text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.accounts}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'accounts' ? null : 'accounts')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'accounts' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="space-y-4">
                <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.common.accounts}</label>
                <div className="grid gap-3">
                  {(() => {
                    const displayedAccounts = subscriptionTier === 'pro' ? tempAccounts : (() => {
                      const seenTypes = new Set();
                      return tempAccounts.filter(acc => {
                        if (seenTypes.has(acc.type)) return false;
                        seenTypes.add(acc.type);
                        return true;
                      });
                    })();

                    const hiddenCount = tempAccounts.length - displayedAccounts.length;

                    return (
                      <>
                        {displayedAccounts.length > 0 ? displayedAccounts.map(acc => (
                          <div key={acc.id} className="flex items-center justify-between bg-theme-card p-4 rounded-2xl border-2 border-theme-border shadow-theme-sm">
                            <div className="flex items-center space-x-3 overflow-hidden">
                              <div className="w-10 h-10 rounded-xl bg-theme-bg flex items-center justify-center border-2 border-theme-border shrink-0">
                                 <i className={`${iconPrefix} ${
                                   acc.type === 'bank' ? 'fa-building-columns' : 
                                   acc.type === 'cash' ? 'fa-wallet' : 
                                   acc.type === 'ewallet' ? 'fa-mobile-retro' :
                                   acc.type === 'savings' ? 'fa-piggy-bank' : 
                                   acc.type === 'liability' ? 'fa-hand-holding-dollar' : 'fa-chart-line'
                                 } text-xs text-accent`}></i>
                              </div>
                              <div className="truncate">
                                <div className="flex items-center space-x-2">
                                  <p className="text-xs font-black text-theme-text uppercase leading-none truncate">{acc.name}</p>
                                  {acc.coaCode && <span className="text-[8px] font-bold text-theme-text/40 bg-theme-text/5 px-1.5 py-0.5 rounded border border-theme-border/10 font-mono">#{acc.coaCode}</span>}
                                </div>
                                <p className={`text-[10px] font-bold font-mono mt-1 ${acc.type === 'liability' ? 'text-rose-500' : 'text-accent'}`}>{formatCurrency(Math.abs(acc.balance))}</p>
                              </div>
                            </div>
                            <div className="flex space-x-2 shrink-0">
                              <button 
                                type="button" 
                                onClick={() => { setOpnameAccount(acc); setActualBalance(Math.abs(acc.balance).toString()); }} 
                                className="w-10 h-10 flex items-center justify-center text-emerald-500 hover:bg-emerald-50 rounded-xl transition-colors border border-transparent hover:border-emerald-500"
                                title={t.common.opname}
                              >
                                <i className={`${iconPrefix} fa-scale-balanced`}></i>
                              </button>
                              <button type="button" onClick={() => setEditingAccount(acc)} className="w-10 h-10 flex items-center justify-center text-accent hover:bg-indigo-50 rounded-xl transition-colors border border-transparent hover:border-accent"><i className={`${iconPrefix} fa-pen-to-square`}></i></button>
                              <button type="button" onClick={() => handleRemoveAccount(acc.id)} className={`min-w-[40px] h-10 px-2 flex items-center justify-center rounded-xl transition-all border border-transparent ${accountToDelete === acc.id ? 'bg-retro-rose text-white text-[8px] font-black uppercase' : 'text-retro-rose hover:bg-rose-50 hover:border-retro-rose'}`}>{accountToDelete === acc.id ? t.common.sure : <i className={`${iconPrefix} fa-trash-can`}></i>}</button>
                            </div>
                          </div>
                        )) : (
                          <div className="p-10 text-center border-2 border-dashed border-theme-border/20 rounded-2xl">
                            <p className="text-[10px] font-black uppercase text-theme-text/70 italic">{t.dashboard.no_data}</p>
                          </div>
                        )}
                        {hiddenCount > 0 && (
                          <div className="p-4 bg-theme-bg/50 border-2 border-dashed border-theme-border/20 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <i className={`${iconPrefix} fa-lock text-theme-text/30`}></i>
                              <p className="text-[9px] font-black uppercase text-theme-text/40 italic">
                                {t.language === 'en' ? `${hiddenCount} accounts hidden (Pro limit)` : `${hiddenCount} akun tersembunyi (Limit Pro)`}
                              </p>
                            </div>
                            <button onClick={onUpgrade} className="text-[8px] font-black uppercase text-accent underline">Upgrade</button>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                <div className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-dashed border-theme-border space-y-4">
                   <div className="text-center space-y-1">
                     <h4 className="text-[10px] font-black uppercase text-theme-text/70">{t.common.add} {t.common.accounts}</h4>
                     <p className="text-[8px] font-bold text-theme-text/70 uppercase">Tambahkan rekening bank, dompet digital, atau uang tunai</p>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.language === 'en' ? 'Account Name' : 'Nama Akun'}</label>
                      <input type="text" value={newAccName || ''} onChange={e => setNewAccName(e.target.value)} placeholder={t.settings.account_name_placeholder} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
                    </div>
                   <div className="grid grid-cols-2 gap-3">
                     <div className="space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.language === 'en' ? 'Type' : 'Tipe'}</label>
                        <select value={newAccType || ''} onChange={e => setNewAccType(e.target.value as any)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                       <option value="bank">{t.common.bank}</option><option value="ewallet">{t.common.ewallet}</option><option value="cash">{t.common.cash}</option><option value="savings">{t.common.savings}</option><option value="investment">{t.common.investment}</option><option value="liability">{t.common.liability}</option>
                      </select>
                      </div>
                      <div className={`space-y-1 ${newAccType === 'liability' && debtTypeOption === 'installment' ? 'hidden' : ''}`}>
                        <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.language === 'en' ? 'Initial Balance' : 'Saldo Saat Ini'}</label>
                        <input 
                          type="text" 
                          value={formatValue(newAccBalance)} 
                          onChange={e => setNewAccBalance(unformatValue(e.target.value))} 
                          placeholder={t.language === 'en' ? `Amount (e.g. 50000)` : `Nominal (cth. 50000)`} 
                          className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" 
                        />
                        <p className="text-[7px] font-bold text-theme-text/40 uppercase mt-1 leading-tight">
                          {t.language === 'en' 
                            ? '* Changing this will create a "Balance Adjustment" transaction to keep history in sync.' 
                            : '* Mengubah ini akan menciptakan transaksi "Penyesuaian Saldo" otomatis agar riwayat tetap sinkron.'}
                        </p>
                      </div>
                   </div>

                    {newAccType === 'liability' && (
                      <div className="p-4 bg-rose-50 border-2 border-dashed border-rose-200 rounded-2xl space-y-4 animate-in zoom-in-95">
                        <div className="flex items-center space-x-2 mb-2">
                          <i className={`${iconPrefix} fa-circle-info text-rose-500 text-xs`}></i>
                          <h5 className="text-[10px] font-black uppercase text-rose-600">{t.settings.debt_details}</h5>
                        </div>

                        <div className="flex space-x-2 bg-rose-100/50 p-1 rounded-xl">
                          <button
                            type="button"
                            onClick={() => setDebtTypeOption('manual')}
                            className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-colors ${debtTypeOption === 'manual' ? 'bg-white text-rose-600 shadow-sm border border-rose-200' : 'text-rose-600/50 hover:bg-white/50'}`}
                          >
                            Hutang Bebas
                          </button>
                          <button
                            type="button"
                            onClick={() => setDebtTypeOption('installment')}
                            className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-colors ${debtTypeOption === 'installment' ? 'bg-white text-rose-600 shadow-sm border border-rose-200' : 'text-rose-600/50 hover:bg-white/50'}`}
                          >
                            Cicilan Rutin
                          </button>
                        </div>
                        
                        {debtTypeOption === 'installment' && (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[8px] font-black uppercase text-rose-600/70 ml-1">{t.settings.debt_installment}</label>
                                <input 
                                  type="text" 
                                  value={formatValue(debtInstallmentAmount)} 
                                  onChange={e => setDebtInstallmentAmount(unformatValue(e.target.value))} 
                                  placeholder={t.language === 'en' ? `Amount (e.g. 50000)` : `Nominal (cth. 50000)`} 
                                  className="w-full bg-white hover:bg-theme-secondary/20 border-2 border-rose-200 hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" 
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[8px] font-black uppercase text-rose-600/70 ml-1">{t.settings.debt_tenor}</label>
                                <input 
                                  type="number" 
                                  value={debtTenor || ''} 
                                  onChange={e => setDebtTenor(e.target.value)} 
                                  placeholder="Contoh: 12" 
                                  className="w-full bg-white border-2 border-rose-200 rounded-xl p-3 text-xs font-mono font-bold text-theme-text" 
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[8px] font-black uppercase text-rose-600/70 ml-1">{t.settings.debt_start_date}</label>
                                <input 
                                  type="date" 
                                  value={debtStartDate || ''} 
                                  onChange={e => setDebtStartDate(e.target.value)} 
                                  className="w-full bg-white border-2 border-rose-200 rounded-xl p-3 text-xs font-bold text-theme-text" 
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[8px] font-black uppercase text-rose-600/70 ml-1">{t.language === 'en' ? 'Total Debt (Calculated)' : 'Total Hutang (Otomatis)'}</label>
                                <div className="w-full bg-rose-100/50 border-2 border-rose-200 rounded-xl p-3 text-xs font-mono font-bold text-rose-700">
                                  {formatValue((parseFloat(debtInstallmentAmount) * parseInt(debtTenor)).toString()) || '0'}
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                        {debtTypeOption === 'manual' && (
                           <div className="text-[9px] font-bold text-rose-600/70 leading-relaxed space-y-2">
                             <p>{t.language === 'en' ? 'A "Free Debt" does not have a fixed installment schedule or amount.' : 'Hutang Bebas tidak memiliki jadwal atau nominal cicilan tetap.'}</p>
                             <p>{t.language === 'en' ? 'Fill the "Initial Balance" above to set the total debt you currently owe. You can pay this debt anytime from the dashboard.' : 'Isi "Saldo Saat Ini" di atas untuk mengatur total hutang. Pembayaran bisa dilakukan kapan saja dari menu utama.'}</p>
                           </div>
                        )}
                      </div>
                    )}
                   <button type="button" onClick={addAccount} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm">{t.common.add} {t.common.accounts}</button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'budget' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-retro-rose border-2 border-theme-border flex items-center justify-center text-white shadow-theme-xs">
                  <i className={`${iconPrefix} fa-bullseye text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.budget}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'budget' ? null : 'budget')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'budget' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="space-y-4">
                <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.budget_reset_day}</label>
                <p className="text-[9px] font-bold text-theme-text/70 uppercase ml-1">{t.settings.budget_reset_day_desc}</p>
                <div className="flex items-center space-x-4">
                   <input type="range" min="1" max="31" value={budgetResetDay || 1} onChange={e => setBudgetResetDay(parseInt(e.target.value) || 1)} className="flex-1 accent-accent" />
                   <div className="w-14 h-14 bg-accent text-accent-text border-2 border-theme-border rounded-xl flex items-center justify-center font-black text-lg shadow-theme-sm">{budgetResetDay}</div>
                </div>
              </section>

              <section className="space-y-4">
                <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.settings.budget_limit_per_category}</label>
                <p className="text-[9px] font-bold text-theme-text/70 uppercase ml-1">{t.settings.budget_limit_per_category_desc}</p>
                <div className="grid gap-3">
                  {(() => {
                    const displayedBudgets = subscriptionTier === 'pro' ? budgets : (() => {
                      let normalCount = 0;
                      let customCount = 0;
                      return budgets.filter(b => {
                        const isCustom = b.categoryIds && b.categoryIds.length > 0;
                        if (isCustom) {
                          if (customCount >= 3) return false;
                          customCount++;
                          return true;
                        } else {
                          if (normalCount >= 3) return false;
                          normalCount++;
                          return true;
                        }
                      });
                    })();

                    const hiddenCount = budgets.length - displayedBudgets.length;

                    return (
                      <>
                        {displayedBudgets.length > 0 ? displayedBudgets.map(b => (
                          <div key={b.id || b.category} className="flex items-center justify-between bg-theme-card p-4 rounded-2xl border-2 border-theme-border shadow-theme-sm">
                             <div className="flex-1">
                               <div className="flex items-center space-x-2">
                                 <p className="text-xs font-black uppercase text-theme-text">{b.label || b.category}</p>
                                 {b.categoryIds && (
                                   <span className="text-[7px] font-black bg-accent/10 text-accent px-1.5 py-0.5 rounded border border-accent/20 uppercase">Custom</span>
                                 )}
                               </div>
                               <p className="text-[10px] font-bold text-accent font-mono mt-1">{formatCurrency(b.limit)}</p>
                               {b.categoryIds && (
                                 <div className="flex flex-wrap gap-1 mt-2">
                                   {b.categoryIds.map(cid => {
                                     const cat = tempCategories.find(c => c.id === cid);
                                     return cat ? (
                                       <span key={cid} className="text-[7px] font-bold text-theme-text/40 bg-theme-bg px-1.5 py-0.5 rounded border border-theme-border/10 uppercase">
                                         {cat.name}
                                       </span>
                                     ) : null;
                                   })}
                                 </div>
                               )}
                             </div>
                             <div className="flex space-x-2">
                               <button type="button" onClick={() => { 
                                 if (b.categoryIds) {
                                   setIsCustomBudget(true);
                                   setCustomBudgetLabel(b.label || b.category);
                                   setSelectedCategoryIds(b.categoryIds);
                                 } else {
                                   setIsCustomBudget(false);
                                   setNewBudCat(b.category);
                                 }
                                 setNewBudLimit(b.limit.toString()); 
                               }} className="text-accent w-10 h-10 flex items-center justify-center"><i className={`${iconPrefix} fa-pen`}></i></button>
                               <button type="button" onClick={() => handleRemoveBudget(b.category)} className={`min-w-[40px] h-10 px-2 flex items-center justify-center rounded-xl transition-all ${budgetToDelete === b.category ? 'bg-retro-rose text-white text-[8px] font-black' : 'text-retro-rose'}`}>{budgetToDelete === b.category ? t.common.sure : <i className={`${iconPrefix} fa-trash`}></i>}</button>
                             </div>
                          </div>
                        )) : (
                          <div className="p-10 text-center border-2 border-dashed border-theme-border/20 rounded-2xl">
                            <p className="text-[10px] font-black uppercase text-theme-text/70 italic">{t.dashboard.no_data}</p>
                          </div>
                        )}
                        {hiddenCount > 0 && (
                          <div className="p-4 bg-theme-bg/50 border-2 border-dashed border-theme-border/20 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <i className={`${iconPrefix} fa-lock text-theme-text/30`}></i>
                              <p className="text-[9px] font-black uppercase text-theme-text/40 italic">
                                {t.language === 'en' ? `${hiddenCount} budgets hidden (Pro limit)` : `${hiddenCount} anggaran tersembunyi (Limit Pro)`}
                              </p>
                            </div>
                            <button onClick={onUpgrade} className="text-[8px] font-black uppercase text-accent underline">Upgrade</button>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                <div className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-dashed border-theme-border space-y-4">
                   <h4 className="text-[10px] font-black uppercase text-theme-text/70 text-center">{budgets.some(b => b.category === (isCustomBudget ? customBudgetLabel : newBudCat)) ? t.common.edit : t.common.add} {t.common.budget}</h4>
                   
                   <div className="flex bg-theme-bg p-1 rounded-xl border-2 border-theme-border">
                     <button 
                       type="button"
                       onClick={() => setIsCustomBudget(false)}
                       className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${!isCustomBudget ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/40'}`}
                     >
                       {t.language === 'en' ? 'Category' : 'Kategori'}
                     </button>
                     <button 
                       type="button"
                       onClick={() => setIsCustomBudget(true)}
                       className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${isCustomBudget ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/40'}`}
                     >
                       {t.language === 'en' ? 'Custom Group' : 'Grup Kustom'}
                     </button>
                   </div>

                   {isCustomBudget ? (
                     <div className="space-y-4">
                       <div className="space-y-1">
                         <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.language === 'en' ? 'Budget Name' : 'Nama Anggaran'}</label>
                         <input 
                           type="text" 
                           value={customBudgetLabel || ''} 
                           onChange={e => setCustomBudgetLabel(e.target.value)} 
                           placeholder="Contoh: Kebutuhan Pokok" 
                           className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" 
                         />
                       </div>
                       <div className="space-y-1">
                         <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.language === 'en' ? 'Include Categories' : 'Pilih Kategori'}</label>
                         <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2 bg-theme-bg/50 rounded-xl border-2 border-theme-border/10 custom-scrollbar">
                           {expenseCategories.map(c => (
                             <button
                               key={c.id}
                               type="button"
                               onClick={() => {
                                 setSelectedCategoryIds(prev => 
                                   prev.includes(c.id) ? prev.filter(id => id !== c.id) : [...prev, c.id]
                                 );
                               }}
                               className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase border-2 transition-all ${selectedCategoryIds.includes(c.id) ? 'bg-accent text-accent-text border-theme-border shadow-theme-xs' : 'bg-theme-bg border-theme-border/20 text-theme-text/40'}`}
                             >
                               {c.name}
                             </button>
                           ))}
                         </div>
                       </div>
                     </div>
                   ) : (
                     <div className="space-y-1">
                       <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.settings.budget_category}</label>
                       <select value={newBudCat || ''} onChange={e => setNewBudCat(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                         <option value="" disabled>{t.settings.select_category}</option>
                         {expenseCategories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                       </select>
                     </div>
                   )}

                   <div className="space-y-1">
                     <label className="text-[8px] font-black uppercase text-theme-text/70 ml-1">{t.settings.amount_limit} ({currency.code})</label>
                     <input type="text" value={formatValue(newBudLimit)} onChange={e => setNewBudLimit(unformatValue(e.target.value))} placeholder={t.language === 'en' ? `Limit Amount (${currency.code})` : `Limit Nominal (${currency.code})`} className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" />
                   </div>
                   <button type="button" onClick={saveBudget} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm">{t.common.save} {t.common.budget}</button>
                   {(isCustomBudget || newBudCat || newBudLimit) && (
                     <button 
                       type="button" 
                       onClick={() => {
                         setIsCustomBudget(false);
                         setCustomBudgetLabel('');
                         setSelectedCategoryIds([]);
                         setNewBudCat('');
                         setNewBudLimit('');
                       }} 
                       className="w-full text-[9px] font-black uppercase text-theme-text/40 hover:underline"
                     >
                       {t.common.cancel}
                     </button>
                   )}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'recurring' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-retro-yellow border-2 border-theme-border flex items-center justify-center text-theme-secondary-text shadow-theme-xs">
                  <i className={`${iconPrefix} fa-clock text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.recurring}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'recurring' ? null : 'recurring')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'recurring' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="space-y-4">
                <label className="text-[10px] font-black text-theme-text/70 uppercase tracking-widest ml-1">{t.common.recurring}</label>
                <div className="grid gap-3">
                  {(() => {
                    const displayedRecurring = recurringList;
                    const hiddenCount = 0;

                    return (
                      <>
                        {displayedRecurring.length > 0 ? displayedRecurring.map(r => (
                          <div key={r.id} className="flex items-center justify-between bg-theme-card p-4 rounded-2xl border-2 border-theme-border shadow-theme-sm">
                             <div className="flex items-center space-x-3">
                               <div className={`w-8 h-8 rounded-lg flex items-center justify-center border-2 border-theme-border text-[10px] ${r.type === 'transfer' ? 'bg-amber-400 text-white' : r.type === 'income' ? 'bg-emerald-400 text-white' : 'bg-rose-400 text-white'}`}><i className={`${iconPrefix} ${r.type === 'transfer' ? 'fa-right-left' : r.type === 'income' ? 'fa-arrow-up' : 'fa-arrow-down'}`}></i></div>
                               <div><p className="text-xs font-black uppercase text-theme-text">{r.description}</p><p className="text-[8px] font-bold text-theme-text/70 uppercase">{r.frequency} • {formatCurrency(r.amount)}</p></div>
                             </div>
                             <div className="flex space-x-2">
                               <button type="button" onClick={() => { 
                                 setEditingRecurring(r); 
                                 setRecDesc(r.description); 
                                 setRecAmount(r.amount.toString()); 
                                 setRecFreq(r.frequency); 
                                 setRecType(r.type); 
                                 setRecCat(r.category); 
                                 setRecAcc(r.accountId); 
                                 if (r.targetAccountId) setRecTargetAcc(r.targetAccountId); 
                                 setRecDay(r.dayOfMonth || r.dayOfWeek || 1); 
                                 setRecEndDate(r.endDate || '');
                               }} className="text-accent w-10 h-10 flex items-center justify-center"><i className={`${iconPrefix} fa-pen`}></i></button>
                               <button type="button" onClick={() => handleRemoveRecurring(r.id)} className={`min-w-[40px] h-10 px-2 flex items-center justify-center rounded-xl transition-all ${recurringToDelete === r.id ? 'bg-retro-rose text-white text-[8px] font-black' : 'text-retro-rose'}`}>{recurringToDelete === r.id ? t.common.sure : <i className={`${iconPrefix} fa-trash`}></i>}</button>
                             </div>
                          </div>
                        )) : (
                          <div className="p-10 text-center border-2 border-dashed border-theme-border/20 rounded-2xl">
                            <p className="text-[10px] font-black uppercase text-theme-text/70 italic">{t.dashboard.no_data}</p>
                          </div>
                        )}
                        {hiddenCount > 0 && (
                          <div className="p-4 bg-theme-bg/50 border-2 border-dashed border-theme-border/20 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <i className={`${iconPrefix} fa-lock text-theme-text/30`}></i>
                              <p className="text-[9px] font-black uppercase text-theme-text/40 italic">
                                {t.language === 'en' ? `${hiddenCount} schedules hidden (Pro limit)` : `${hiddenCount} jadwal tersembunyi (Limit Pro)`}
                              </p>
                            </div>
                            <button onClick={onUpgrade} className="text-[8px] font-black uppercase text-accent underline">Upgrade</button>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                <div className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-dashed border-theme-border space-y-4">
                   <h4 className="text-[10px] font-black uppercase text-theme-text/70 text-center">{editingRecurring ? t.common.edit : t.common.add} {t.common.recurring}</h4>
                   <input type="text" value={recDesc || ''} onChange={e => setRecDesc(e.target.value)} placeholder={t.settings.recurring_name_placeholder} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
                   
                   <div className="grid grid-cols-2 gap-3">
                     <select value={recType || ''} onChange={e => setRecType(e.target.value as any)} className="bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                       <option value="expense">{t.common.expense}</option>
                       <option value="income">{t.common.income}</option>
                       <option value="transfer">{t.common.transfer}</option>
                     </select>
                     <select value={recFreq || ''} onChange={e => setRecFreq(e.target.value as any)} className="bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                       <option value="daily">{t.common.daily}</option>
                       <option value="weekly">{t.common.weekly}</option>
                       <option value="monthly">{t.common.monthly}</option>
                       <option value="yearly">{t.common.yearly}</option>
                     </select>
                   </div>

                    <input 
                      type="text" 
                      value={formatValue(recAmount)} 
                      onChange={e => setRecAmount(unformatValue(e.target.value))} 
                      placeholder={t.language === 'en' ? `Amount (e.g. 50000)` : `Nominal (cth. 50000)`} 
                      className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" 
                    />
                   
                   <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.settings.account}</label>
                        <select value={recAcc || ''} onChange={e => setRecAcc(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                          <option value="" disabled>{t.settings.select_account}</option>
                          {tempAccounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.settings.category_or_target}</label>
                        {recType === 'transfer' ? (
                          <select value={recTargetAcc || ''} onChange={e => setRecTargetAcc(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                            <option value="" disabled>{t.settings.select_target_account}</option>
                            {tempAccounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </select>
                        ) : (
                          <select value={recCat || ''} onChange={e => setRecCat(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                            <option value="" disabled>{t.settings.select_category}</option>
                            {(recType === 'income' ? incomeCategories : expenseCategories).map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                          </select>
                        )}
                      </div>
                   </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.settings.bill_day} {t.settings.bill_day_hint}</label>
                        <input type="number" min="1" max="31" value={recDay || ''} onChange={e => setRecDay(parseInt(e.target.value) || 1)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.settings.debt_end_date}</label>
                        <input type="date" value={recEndDate || ''} onChange={e => setRecEndDate(e.target.value)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
                      </div>
                    </div>

                   <button type="button" onClick={addRecurring} disabled={isSavingRecurring} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm flex items-center justify-center space-x-2 active:translate-x-0.5 active:translate-y-0.5 transition-all">
                     {isSavingRecurring ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-plus`}></i>}
                     <span>{editingRecurring ? t.settings.btn_update_schedule : t.settings.btn_save_schedule}</span>
                   </button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-2xl bg-accent border-2 border-theme-border flex items-center justify-center text-accent-text shadow-theme-xs">
                    <i className={`${iconPrefix} fa-tags text-lg`}></i>
                  </div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.categories}</h3>
                    <button 
                      onClick={() => setShowHelp(showHelp === 'categories' ? null : 'categories')}
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'categories' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                    >
                      <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                    </button>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={handleResetCategories}
                  className="px-4 py-2 bg-theme-bg border-2 border-theme-border rounded-xl text-[9px] font-black uppercase text-theme-text/60 hover:text-accent hover:border-accent transition-all shadow-theme-xs"
                >
                  <i className={`${iconPrefix} fa-rotate mr-2`}></i>
                  {t.language === 'en' ? 'Reset to Default' : 'Reset ke Default'}
                </button>
              </div>

              <section className="space-y-6">
                {/* Expense Categories */}
                <div>
                  <h4 className="text-[10px] font-black uppercase text-retro-rose mb-3 flex items-center">
                    <i className={`${iconPrefix} fa-arrow-trend-down mr-2`}></i>
                    {t.language === 'en' ? 'Expense' : 'Pengeluaran'}
                  </h4>
                  <div className="space-y-2">
                    {expenseCategories.filter(c => !c.parentId).map(parent => (
                      <div key={parent.id} className="space-y-1">
                        <div className="flex items-center justify-between bg-theme-card p-3 rounded-2xl border-2 border-theme-border shadow-theme-sm">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-theme-bg flex items-center justify-center border-2 border-theme-border text-accent">
                              <i className={`${iconPrefix} ${parent.icon || 'fa-tag'} text-[10px]`}></i>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="text-[10px] font-black uppercase text-theme-text">{parent.name}</span>
                              {parent.coaCode && <span className="text-[7px] font-bold text-accent/60 bg-accent/5 px-1 py-0.5 rounded border border-accent/10 font-mono">#{parent.coaCode}</span>}
                            </div>
                          </div>
                          <div className="flex space-x-1">
                            <button type="button" onClick={() => { setEditingCategory(parent); setNewCategoryName(parent.name); setNewCategoryType(parent.type as any); setNewCategoryParentId(parent.parentId); setNewCategoryIcon(parent.icon); }} className="w-8 h-8 flex items-center justify-center text-accent hover:bg-indigo-50 rounded-lg transition-colors"><i className={`${iconPrefix} fa-pen text-[9px]`}></i></button>
                            <button type="button" onClick={() => handleRemoveCategory(parent.id)} className={`min-w-[32px] h-8 px-1 flex items-center justify-center rounded-lg transition-all ${categoryToDelete === parent.id ? 'bg-retro-rose text-white text-[7px] font-black' : 'text-retro-rose'}`}>{categoryToDelete === parent.id ? t.common.sure : <i className={`${iconPrefix} fa-trash text-[9px]`}></i>}</button>
                          </div>
                        </div>
                        {/* Sub Categories */}
                        <div className="ml-8 space-y-1 relative">
                          <div className="absolute left-[-16px] top-0 bottom-4 w-px bg-theme-border/20"></div>
                          {expenseCategories.filter(c => c.parentId === parent.id).map(sub => (
                            <div key={sub.id} className="flex items-center justify-between bg-theme-card/50 p-2 rounded-xl border-2 border-theme-border/20 shadow-theme-xs relative">
                              <div className="absolute left-[-16px] top-1/2 w-4 h-px bg-theme-border/20"></div>
                              <div className="flex items-center space-x-2">
                                <div className="w-6 h-6 rounded-md bg-theme-bg flex items-center justify-center border border-theme-border/30 text-accent/70">
                                  <i className={`${iconPrefix} ${sub.icon || 'fa-tag'} text-[8px]`}></i>
                                </div>
                                <span className="text-[9px] font-bold uppercase text-theme-text/80">{sub.name}</span>
                                {sub.coaCode && <span className="text-[7px] font-bold text-accent/40 bg-accent/5 px-1 py-0.5 rounded border border-theme-border/10 font-mono">#{sub.coaCode}</span>}
                              </div>
                              <div className="flex space-x-1">
                                <button type="button" onClick={() => { setEditingCategory(sub); setNewCategoryName(sub.name); setNewCategoryType(sub.type as any); setNewCategoryParentId(sub.parentId); setNewCategoryIcon(sub.icon); }} className="w-6 h-6 flex items-center justify-center text-accent hover:bg-indigo-50 rounded-md transition-colors"><i className={`${iconPrefix} fa-pen text-[8px]`}></i></button>
                                <button type="button" onClick={() => handleRemoveCategory(sub.id)} className={`min-w-[24px] h-6 px-1 flex items-center justify-center rounded-md transition-all ${categoryToDelete === sub.id ? 'bg-retro-rose text-white text-[6px] font-black' : 'text-retro-rose'}`}>{categoryToDelete === sub.id ? t.common.sure : <i className={`${iconPrefix} fa-trash text-[8px]`}></i>}</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Income Categories */}
                <div>
                  <h4 className="text-[10px] font-black uppercase text-emerald-500 mb-3 flex items-center">
                    <i className={`${iconPrefix} fa-arrow-trend-up mr-2`}></i>
                    {t.language === 'en' ? 'Income' : 'Pemasukan'}
                  </h4>
                  <div className="space-y-2">
                    {incomeCategories.filter(c => !c.parentId).map(parent => (
                      <div key={parent.id} className="space-y-1">
                        <div className="flex items-center justify-between bg-theme-card p-3 rounded-2xl border-2 border-theme-border shadow-theme-sm">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-theme-bg flex items-center justify-center border-2 border-theme-border text-emerald-500">
                              <i className={`${iconPrefix} ${parent.icon || 'fa-tag'} text-[10px]`}></i>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="text-[10px] font-black uppercase text-theme-text">{parent.name}</span>
                              {parent.coaCode && <span className="text-[7px] font-bold text-emerald-500/60 bg-emerald-500/5 px-1 py-0.5 rounded border border-emerald-500/10 font-mono">#{parent.coaCode}</span>}
                            </div>
                          </div>
                          <div className="flex space-x-1">
                            <button type="button" onClick={() => { setEditingCategory(parent); setNewCategoryName(parent.name); setNewCategoryType(parent.type as any); setNewCategoryParentId(parent.parentId); setNewCategoryIcon(parent.icon); }} className="w-8 h-8 flex items-center justify-center text-accent hover:bg-indigo-50 rounded-lg transition-colors"><i className={`${iconPrefix} fa-pen text-[9px]`}></i></button>
                            <button type="button" onClick={() => handleRemoveCategory(parent.id)} className={`min-w-[32px] h-8 px-1 flex items-center justify-center rounded-lg transition-all ${categoryToDelete === parent.id ? 'bg-retro-rose text-white text-[7px] font-black' : 'text-retro-rose'}`}>{categoryToDelete === parent.id ? t.common.sure : <i className={`${iconPrefix} fa-trash text-[9px]`}></i>}</button>
                          </div>
                        </div>
                        {/* Sub Categories */}
                        <div className="ml-8 space-y-1 relative">
                          <div className="absolute left-[-16px] top-0 bottom-4 w-px bg-theme-border/20"></div>
                          {incomeCategories.filter(c => c.parentId === parent.id).map(sub => (
                            <div key={sub.id} className="flex items-center justify-between bg-theme-card/50 p-2 rounded-xl border-2 border-theme-border/20 shadow-theme-xs relative">
                              <div className="absolute left-[-16px] top-1/2 w-4 h-px bg-theme-border/20"></div>
                              <div className="flex items-center space-x-2">
                                <div className="w-6 h-6 rounded-md bg-theme-bg flex items-center justify-center border border-theme-border/30 text-emerald-500/70">
                                  <i className={`${iconPrefix} ${sub.icon || 'fa-tag'} text-[8px]`}></i>
                                </div>
                                <span className="text-[9px] font-bold uppercase text-theme-text/80">{sub.name}</span>
                                {sub.coaCode && <span className="text-[7px] font-bold text-emerald-500/50 bg-emerald-500/5 px-1 py-0.5 rounded border border-theme-border/10 font-mono">#{sub.coaCode}</span>}
                              </div>
                              <div className="flex space-x-1">
                                <button type="button" onClick={() => { setEditingCategory(sub); setNewCategoryName(sub.name); setNewCategoryType(sub.type as any); setNewCategoryParentId(sub.parentId); setNewCategoryIcon(sub.icon); }} className="w-6 h-6 flex items-center justify-center text-accent hover:bg-indigo-50 rounded-md transition-colors"><i className={`${iconPrefix} fa-pen text-[8px]`}></i></button>
                                <button type="button" onClick={() => handleRemoveCategory(sub.id)} className={`min-w-[24px] h-6 px-1 flex items-center justify-center rounded-md transition-all ${categoryToDelete === sub.id ? 'bg-retro-rose text-white text-[6px] font-black' : 'text-retro-rose'}`}>{categoryToDelete === sub.id ? t.common.sure : <i className={`${iconPrefix} fa-trash text-[8px]`}></i>}</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Add Category Form */}
                <div className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-dashed border-theme-border space-y-4">
                   <h4 className="text-[10px] font-black uppercase text-theme-text/40 text-center">{editingCategory ? t.common.edit : t.common.add} {t.common.categories}</h4>
                   <div className="space-y-1">
                     <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.language === 'en' ? 'Category Name' : 'Nama Kategori'}</label>
                     <input type="text" value={newCategoryName || ''} onChange={e => setNewCategoryName(e.target.value)} placeholder={t.settings.category_name_placeholder} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
                   </div>
                   <div className="grid grid-cols-2 gap-3">
                     <div className="space-y-1">
                       <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.language === 'en' ? 'Type' : 'Tipe'}</label>
                       <select value={newCategoryType || ''} onChange={e => setNewCategoryType(e.target.value as any)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                         <option value="expense">{t.common.expense}</option>
                         <option value="income">{t.common.income}</option>
                       </select>
                     </div>
                     <div className="space-y-1">
                       <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">{t.language === 'en' ? 'Parent' : 'Induk'}</label>
                       <select value={newCategoryParentId || ''} onChange={e => setNewCategoryParentId(e.target.value || undefined)} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                         <option value="">{t.language === 'en' ? 'None (Main Category)' : 'Tidak Ada (Kategori Utama)'}</option>
                         {(newCategoryType === 'expense' ? expenseCategories : incomeCategories).filter(c => !c.parentId && c.id !== editingCategory?.id).map(c => (
                           <option key={c.id} value={c.id}>{c.name}</option>
                         ))}
                       </select>
                     </div>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[8px] font-black uppercase text-theme-text/40 ml-1">Icon</label>
                      <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2 bg-theme-bg/50 rounded-xl border-2 border-theme-border/10 custom-scrollbar">
                        {[
                           'fa-utensils', 'fa-shopping-basket', 'fa-hamburger', 'fa-coffee', 
                           'fa-car', 'fa-gas-pump', 'fa-bus', 'fa-motorcycle', 'fa-road', 'fa-tools', 
                           'fa-shopping-bag', 'fa-tshirt', 'fa-laptop', 'fa-house-chimney', 'fa-palette', 
                           'fa-heartbeat', 'fa-pills', 'fa-user-md', 'fa-dumbbell', 
                           'fa-graduation-cap', 'fa-book-reader', 'fa-book', 
                           'fa-gamepad', 'fa-film', 'fa-plane', 
                           'fa-file-invoice', 'fa-bolt', 'fa-wifi', 'fa-mobile-alt', 
                           'fa-credit-card', 'fa-house-user', 'fa-car-side', 
                           'fa-hand-holding-heart', 'fa-hand-holding-usd', 'fa-gift', 
                           'fa-briefcase', 'fa-wallet', 'fa-percentage', 'fa-store', 'fa-box', 'fa-laptop-code', 
                           'fa-chart-line', 'fa-coins', 'fa-university', 'fa-plus-circle', 'fa-money-bill-wave', 'fa-box-open',
                           'fa-ellipsis-h'
                         ].map(icon => (
                          <button 
                            key={icon}
                            type="button"
                            onClick={() => setNewCategoryIcon(icon)}
                            className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all ${newCategoryIcon === icon ? 'bg-accent text-accent-text border-theme-border shadow-theme-xs' : 'bg-theme-bg border-theme-border/20 text-theme-text/40 hover:border-theme-border'}`}
                          >
                            <i className={`${iconPrefix} ${icon} text-[10px]`}></i>
                          </button>
                        ))}
                      </div>
                   </div>
                   <button type="button" onClick={addCategory} className="w-full py-4 bg-accent text-white border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm">{editingCategory ? t.common.save : t.common.add} {t.common.categories}</button>
                   {editingCategory && <button type="button" onClick={() => { setEditingCategory(null); setNewCategoryName(''); setNewCategoryParentId(undefined); setNewCategoryIcon(undefined); }} className="w-full text-[9px] font-black uppercase text-theme-text/40 hover:underline">{t.common.cancel}</button>}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-500 border-2 border-theme-border flex items-center justify-center text-white shadow-theme-xs">
                  <i className={`${iconPrefix} fa-link text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.language === 'en' ? 'Integrations' : 'Integrasi'}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'integrations' ? null : 'integrations')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'integrations' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-theme-border shadow-theme-sm space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm">
                    <i className={`${iconPrefix} fa-file-excel text-2xl text-emerald-600`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-theme-text">Google Sheets Sync</h3>
                    <p className="text-[10px] font-bold text-theme-text/50 uppercase">Simpan data transaksi di Google Drive Anda</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/70 leading-relaxed">
                    Fitur ini memungkinkan Anda memiliki salinan data transaksi di Google Sheets secara otomatis. Sangat berguna untuk analisis lebih lanjut di Excel atau sebagai backup pribadi.
                  </p>
                  
                  {settings.spreadsheetId ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-emerald-50 border-2 border-emerald-200 rounded-2xl flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black text-emerald-700 uppercase">Status: Terhubung</p>
                          <p className="text-[8px] font-bold text-emerald-600 uppercase">Terakhir Sync: {settings.lastSync ? new Date(settings.lastSync).toLocaleString('id-ID') : 'Belum pernah'}</p>
                        </div>
                        <a 
                          href={`https://docs.google.com/spreadsheets/d/${settings.spreadsheetId}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[10px] font-black text-accent underline uppercase"
                        >
                          Buka Sheet
                        </a>
                      </div>
                      <button 
                        onClick={handleSyncNow} 
                        disabled={isSyncingSheets}
                        className="w-full py-4 bg-accent text-white border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                      >
                        {isSyncingSheets ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-upload`}></i>}
                        <span>{t.language === 'en' ? 'Push to Sheets' : 'Kirim ke Sheets'}</span>
                      </button>
                      <button 
                        onClick={handlePullFromSheets} 
                        disabled={isSyncingSheets}
                        className="w-full py-4 bg-theme-bg text-theme-text border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                      >
                        {isSyncingSheets ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-download text-accent`}></i>}
                        <span>{t.language === 'en' ? 'Pull from Sheets' : 'Tarik dari Sheets'}</span>
                      </button>
                      <button 
                        onClick={handleDisconnectSheets}
                        className="w-full py-2 text-rose-600 font-bold text-[10px] uppercase hover:underline"
                      >
                        {t.language === 'en' ? 'Disconnect' : 'Putuskan Koneksi'}
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={handleConnectSheets} 
                      disabled={isSyncingSheets}
                      className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-3 text-theme-text"
                    >
                      <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
                      <span>Hubungkan ke Google Sheets</span>
                    </button>
                  )}
                  
                  {sheetsSyncResult && (
                    <div className={`p-4 border-2 border-theme-border rounded-2xl text-[10px] text-center font-bold ${sheetsSyncResult.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {sheetsSyncResult.msg}
                    </div>
                  ) }

                  {/* Setup Guide for Client ID */}
                  {!settings.spreadsheetId && (
                    <div className="mt-6 p-6 bg-theme-bg border-2 border-dashed border-theme-border rounded-2xl">
                      <h4 className="text-[10px] font-black uppercase text-theme-text/70 mb-3 flex items-center">
                        <i className={`${iconPrefix} fa-circle-info mr-2 text-accent`}></i>
                        Petunjuk Setup Google Sheets (Hanya Sekali)
                      </h4>
                      <p className="text-[9px] font-bold text-theme-text/60 mb-4 leading-relaxed">
                        Fitur ini memungkinkan Anda menyimpan cadangan data transaksi secara otomatis ke Google Sheets pribadi Anda.
                      </p>
                      <ol className="text-[9px] font-bold text-theme-text/60 space-y-2 list-decimal ml-4">
                        <li>Buka <a href="https://console.cloud.google.com/" target="_blank" className="text-accent underline">Google Cloud Console</a>.</li>
                        <li>Buat Proyek & Aktifkan <b>Google Sheets API</b> & <b>Google Drive API</b>.</li>
                        <li>Buka <b>Credentials</b> &gt; <b>Create Credentials</b> &gt; <b>OAuth client ID</b>.</li>
                        <li>Pilih <b>Web application</b>.</li>
                        <li>Pada <b>Authorized JavaScript origins</b>, tambahkan URL ini:
                          <div className="mt-1 p-2 bg-theme-bg border border-theme-border rounded font-mono text-[8px] break-all select-all text-theme-text">
                            {window.location.origin}
                          </div>
                        </li>
                        <li>Salin <b>Client ID</b> dan masukkan ke <b>Environment Variables</b> aplikasi dengan nama <code className="bg-theme-secondary px-1 rounded text-theme-text">VITE_GOOGLE_CLIENT_ID</code>.</li>
                      </ol>
                      <p className="mt-4 text-[8px] italic text-theme-text/50">
                        * Catatan: Untuk versi produksi, setup ini hanya dilakukan sekali oleh pengembang. User tidak perlu melakukan ini.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <section className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-theme-border shadow-theme-sm space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm">
                    <i className={`${iconPrefix} fa-paper-plane text-2xl text-sky-500`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-theme-text">Telegram Bot Dashboard</h3>
                    <p className="text-[10px] font-bold text-theme-text/50 uppercase">Dashboard kedua di saku Anda</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/70 leading-relaxed">
                    Hubungkan akun Anda dengan Telegram Bot untuk mencatat transaksi secepat kilat dan bertanya tentang kondisi keuangan Anda melalui chat.
                  </p>
                  
                  {telegramChatId ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-sky-50 border-2 border-sky-200 rounded-2xl flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black text-sky-700 uppercase">Status: Terhubung ✅</p>
                          {settings.telegramUsername && (
                            <p className="text-[9px] font-bold text-sky-600">@{settings.telegramUsername}</p>
                          )}
                          {settings.telegramFirstName && (
                            <p className="text-[8px] font-medium text-sky-500">{settings.telegramFirstName}</p>
                          )}
                          <p className="text-[8px] font-bold text-sky-400 uppercase mt-1">ID: {telegramChatId}</p>
                        </div>
                        <i className={`${iconPrefix} fa-circle-check text-sky-500`}></i>
                      </div>
                      <button 
                        onClick={handleUnlinkTelegram}
                        className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all text-rose-600"
                      >
                        Putuskan Koneksi Telegram
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {!telegramLink ? (
                        <div className="space-y-4">
                          <div className="p-4 bg-theme-bg border-2 border-theme-border rounded-2xl flex flex-col items-center justify-center space-y-3">
                            <i className={`${iconPrefix} fa-robot text-sky-500 text-3xl`}></i>
                            <p className="text-[10px] font-bold text-center text-theme-text/80">
                              Buka bot Telegram kami <a href={`https://t.me/${import.meta.env.VITE_TELEGRAM_BOT_NAME || 'DirekapinBot'}`} target="_blank" rel="noreferrer" className="text-sky-500 underline font-black">@{import.meta.env.VITE_TELEGRAM_BOT_NAME || 'DirekapinBot'}</a>, 
                              lalu ketikkan <code className="bg-theme-secondary px-1 py-0.5 rounded text-accent font-mono">/id</code>.
                            </p>
                          </div>
                          <div className="pt-2">
                             <p className="text-[9px] font-black uppercase text-theme-text/40 mb-3 text-center">Masukkan Chat ID Anda Di Bawah</p>
                             <div className="flex space-x-2">
                               <input 
                                 type="text" 
                                 value={manualTelegramChatId}
                                 onChange={e => setManualTelegramChatId(e.target.value)}
                                 placeholder="Masukkan Chat ID (misal: 123456)"
                                 className="flex-1 bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text focus:outline-none focus:border-accent shadow-inner"
                               />
                               <button 
                                 onClick={handleManualLinkTelegram}
                                 disabled={isSavingManualTelegram || !manualTelegramChatId}
                                 className="px-6 bg-sky-500 hover:bg-sky-600 text-white border-2 border-theme-border rounded-xl font-black text-[10px] uppercase shadow-theme-xs disabled:opacity-50 transition-all hover:-translate-y-1"
                               >
                                  {isSavingManualTelegram ? '...' : 'Hubungkan'}
                               </button>
                             </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="p-4 bg-theme-bg border-2 border-dashed border-accent rounded-2xl text-center">
                            <p className="text-[10px] font-bold text-theme-text/70 mb-2">Klik tombol di bawah untuk membuka Telegram dan tekan 'Start'</p>
                            <a 
                              href={telegramLink} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="inline-block px-6 py-3 bg-sky-500 text-white border-2 border-theme-border rounded-xl font-black text-[10px] uppercase shadow-theme-xs"
                            >
                              Buka Telegram Bot
                            </a>
                          </div>
                          <p className="text-[8px] text-center text-theme-text/40 italic">Link ini berlaku selama 1 jam.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm">
                    <i className={`${iconPrefix} fa-download text-2xl text-accent`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-theme-text">Download Data</h3>
                    <p className="text-[10px] font-bold text-theme-text/70 uppercase">Ekspor transaksi ke format Excel/CSV</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                    Unduh seluruh riwayat transaksi Anda dalam format CSV yang bisa dibuka langsung di Microsoft Excel atau Google Sheets.
                  </p>
                  <button 
                    onClick={handleDownloadCSV}
                    className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-3 text-theme-text"
                  >
                    <i className={`${iconPrefix} fa-file-csv text-lg`}></i>
                    <span>Download Transaksi (.CSV)</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'help' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-theme-secondary border-2 border-theme-border flex items-center justify-center text-theme-text shadow-theme-xs">
                  <i className={`${iconPrefix} fa-circle-question text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.help}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'help' ? null : 'help')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'help' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="bg-theme-card p-6 rounded-[2.5rem] border-2 border-theme-border shadow-theme-sm space-y-4">
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                    {t.language === 'en' ? 'Need help understanding our features? We provide an interactive guide that will guide you step by step.' : 'Butuh bantuan untuk memahami fitur-fitur kami? Kami menyediakan panduan interaktif yang akan membimbing Anda langkah demi langkah.'}
                  </p>
                  <button 
                    type="button" 
                    onClick={() => {
                      revertTheme();
                      onOpenTutorial?.();
                      onClose();
                    }} 
                    className="w-full py-5 bg-accent text-white border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-3"
                  >
                    <i className={`${iconPrefix} fa-play`}></i>
                    <span>{t.language === 'en' ? 'Start Interactive Guide' : 'Mulai Panduan Interaktif'}</span>
                  </button>
                </div>
              </section>

              <section className="bg-theme-card p-6 rounded-[32px] border-2 border-theme-border shadow-theme-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[10px] font-black uppercase text-theme-text">{t.language === 'en' ? 'Floating Help Button' : 'Tombol Bantuan Melayang'}</h4>
                    <p className="text-[8px] font-bold text-theme-text/60 uppercase">{t.language === 'en' ? 'Hide if you are already an expert' : 'Sembunyikan jika kamu sudah mahir'}</p>
                  </div>
                  <button 
                    onClick={() => setHideHelpButton(!hideHelpButton)} 
                    className={`w-14 h-8 rounded-full border-2 border-theme-border transition-all relative ${hideHelpButton ? 'bg-retro-rose' : 'bg-theme-secondary/20'}`}
                  >
                    <div className={`absolute top-1 w-5 h-5 rounded-full border-2 border-theme-border bg-theme-card transition-all ${hideHelpButton ? 'left-7' : 'left-1'}`}></div>
                  </button>
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-4">
                <h4 className="text-[10px] font-black uppercase text-theme-text/70">{t.language === 'en' ? 'Quick Tips' : 'Tips Cepat'}</h4>
                <ul className="space-y-3">
                  {[
                    { icon: 'fa-microphone', text: t.language === 'en' ? 'Use Voice Mode to record transactions faster.' : 'Gunakan Mode Bicara untuk mencatat transaksi lebih cepat.' },
                    { icon: 'fa-robot', text: t.language === 'en' ? 'Our AI can analyze shopping receipts from photos or PDFs.' : 'AI kami bisa menganalisis struk belanja dari foto atau PDF.' },
                    { icon: 'fa-chart-pie', text: t.language === 'en' ? 'Monitor your financial health on the Dashboard regularly.' : 'Pantau kesehatan keuanganmu di Dashboard secara rutin.' }
                  ].map((tip, i) => (
                    <li key={i} className="flex items-start space-x-3">
                      <i className={`${iconPrefix} ${tip.icon} mt-1 text-accent text-[10px]`}></i>
                      <p className="text-[10px] font-bold text-theme-text/80">{tip.text}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="bg-theme-secondary/10 p-6 rounded-[32px] border-2 border-dashed border-theme-secondary shadow-theme-sm space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-theme-secondary border-2 border-theme-border flex items-center justify-center text-theme-secondary-text shadow-theme-xs">
                    <i className={`${iconPrefix} fa-vial text-lg`}></i>
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black uppercase text-theme-text">{t.language === 'en' ? 'Demo Mode' : 'Mode Demo'}</h4>
                    <p className="text-[8px] font-bold text-theme-text/60 uppercase">{t.language === 'en' ? 'For testing purposes only' : 'Hanya untuk tujuan pengujian'}</p>
                  </div>
                </div>
                <p className="text-[10px] font-bold text-theme-text/60 leading-relaxed">
                  {t.language === 'en' 
                    ? 'Generate 1 year of dummy data (transactions, accounts, budgets) to test all features. Warning: This will add many records to your account.' 
                    : 'Buat data dummy selama 1 tahun (transaksi, akun, anggaran) untuk menguji semua fitur. Peringatan: Ini akan menambah banyak catatan ke akun Anda.'}
                </p>
                <button 
                  type="button"
                  onClick={async () => {
                    if (window.confirm(t.language === 'en' ? "Generate demo data? This will add many transactions to your current account." : "Buat data demo? Ini akan menambah banyak transaksi ke akun Anda saat ini.")) {
                      setIsSaving(true);
                      const res = await financeService.generateDemoData();
                      setIsSaving(false);
                      alert(res.message);
                      if (res.success) window.location.reload();
                    }
                  }}
                  disabled={isSaving}
                  className="w-full py-4 bg-theme-secondary text-theme-secondary-text border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                >
                  {isSaving ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-vial`}></i>}
                  <span>{t.language === 'en' ? 'Generate Demo Data' : 'Buat Data Demo'}</span>
                </button>
              </section>
            </div>
          )}



          {activeTab === 'security' && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }} 
              animate={{ opacity: 1, x: 0 }} 
              className="space-y-8"
            >
              <div className="flex items-center space-x-4 mb-8">
                <div className="w-12 h-12 bg-accent border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-sm">
                  <i className={`${iconPrefix} fa-shield-halved text-white`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tighter italic">{t.common.security}</h2>
                    <p className="text-[10px] font-black uppercase opacity-60">Manage your account access</p>
                  </div>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'security' ? null : 'security')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'security' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <div className="retro-card p-6 bg-theme-card">
                <h3 className="text-sm font-black uppercase mb-4 flex items-center">
                  <i className={`${iconPrefix} fa-key mr-2 text-accent`}></i>
                  {t.language === 'en' ? 'Password Management' : 'Manajemen Password'}
                </h3>
                
                <p className="text-[10px] font-bold text-theme-text/60 mb-6">
                  {t.language === 'en' 
                    ? 'If you logged in via Google or Phone, you can set a password here to enable email/password login later.' 
                    : 'Jika Anda login melalui Google atau HP, Anda dapat mengatur password di sini untuk mengaktifkan login email/password nanti.'}
                </p>

                <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-md">
                  <div>
                    <label className="block text-[10px] font-black uppercase mb-2 opacity-60">
                      {t.language === 'en' ? 'New Password' : 'Password Baru'}
                    </label>
                    <input
                      type="password"
                      value={newPassword || ''}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-black focus:ring-0 focus:border-accent transition-all"
                      placeholder="••••••••"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase mb-2 opacity-60">
                      {t.language === 'en' ? 'Confirm New Password' : 'Konfirmasi Password Baru'}
                    </label>
                    <input
                      type="password"
                      value={confirmPassword || ''}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-black focus:ring-0 focus:border-accent transition-all"
                      placeholder="••••••••"
                      required
                    />
                  </div>

                  {passwordError && (
                    <div className="p-3 bg-rose-500/10 border-2 border-rose-500 rounded-xl text-[10px] font-black text-rose-500 uppercase">
                      <i className={`${iconPrefix} fa-circle-exclamation mr-2`}></i>
                      {passwordError}
                    </div>
                  )}

                  {passwordSuccess && (
                    <div className="p-3 bg-emerald-500/10 border-2 border-emerald-500 rounded-xl text-[10px] font-black text-emerald-500 uppercase">
                      <i className={`${iconPrefix} fa-circle-check mr-2`}></i>
                      {t.language === 'en' ? 'Password updated successfully!' : 'Password berhasil diperbarui!'}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isUpdatingPassword}
                    className="w-full py-3 bg-accent text-white border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all disabled:opacity-50"
                  >
                    {isUpdatingPassword ? (
                      <i className={`${iconPrefix} fa-spinner fa-spin mr-2`}></i>
                    ) : (
                      <i className={`${iconPrefix} fa-save mr-2`}></i>
                    )}
                    {t.language === 'en' ? 'Update Password' : 'Perbarui Password'}
                  </button>
                </form>
              </div>

              {/* Local Privacy Mode is now permanently enforced for data tables natively through DB instances. Toggle removed. */}

              <div className="retro-card p-6 bg-theme-secondary/10 border-dashed">
                <h3 className="text-sm font-black uppercase mb-4 flex items-center">
                  <i className={`${iconPrefix} fa-fingerprint mr-2 text-accent`}></i>
                  {t.language === 'en' ? 'Two-Factor Authentication' : 'Autentikasi Dua Faktor'}
                </h3>
                <p className="text-[10px] font-bold text-theme-text/40 italic">
                  {t.language === 'en' 
                    ? '2FA features are coming soon for Pro users to provide an extra layer of security.' 
                    : 'Fitur 2FA akan segera hadir untuk pengguna Pro untuk memberikan lapisan keamanan ekstra.'}
                </p>
              </div>
            </motion.div>
          )}

          {activeTab === 'system' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-theme-text border-2 border-theme-border flex items-center justify-center text-theme-bg shadow-theme-xs">
                  <i className={`${iconPrefix} fa-gears text-lg`}></i>
                </div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-black uppercase tracking-tight text-theme-text leading-none">{t.common.system}</h3>
                  <button 
                    onClick={() => setShowHelp(showHelp === 'system' ? null : 'system')}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${showHelp === 'system' ? 'bg-accent text-accent-text shadow-theme-xs' : 'text-theme-text/30 hover:text-accent'}`}
                  >
                    <i className={`${iconPrefix} fa-circle-info text-[10px]`}></i>
                  </button>
                </div>
              </div>

              <section className="space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm"><i className={`${iconPrefix} fa-globe text-2xl text-accent`}></i></div>
                  <div><h3 className="text-sm font-black uppercase text-theme-text">{t.settings.localization}</h3><p className="text-[10px] font-bold text-theme-text/70 uppercase">{t.language === 'en' ? 'Customize the app to your needs' : 'Sesuaikan aplikasi dengan kebutuhanmu'}</p></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-theme-text/70 ml-1">{t.settings.language}</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setLanguage('id')} className={`py-3 rounded-xl border-2 border-theme-border font-black text-[10px] uppercase transition-all ${language === 'id' ? 'bg-theme-secondary shadow-theme-sm' : 'bg-theme-bg opacity-80'}`}>Bahasa Indonesia</button>
                      <button type="button" onClick={() => setLanguage('en')} className={`py-3 rounded-xl border-2 border-theme-border font-black text-[10px] uppercase transition-all ${language === 'en' ? 'bg-accent text-accent-text shadow-theme-sm' : 'bg-theme-bg opacity-80'}`}>English</button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-theme-text/70 ml-1">{t.settings.currency}</label>
                    <select 
                      value={currency.code} 
                      onChange={e => {
                        const selected = SUPPORTED_CURRENCIES.find(c => c.code === e.target.value);
                        if (selected) setCurrency(selected);
                      }}
                      className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text"
                    >
                      {SUPPORTED_CURRENCIES.map(c => (
                        <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm"><i className={`${iconPrefix} fa-palette text-2xl text-accent`}></i></div>
                  <div><h3 className="text-sm font-black uppercase text-theme-text">{t.settings.personalization}</h3><p className="text-[10px] font-bold text-theme-text/70 uppercase">{t.language === 'en' ? 'Make the app yours' : 'Buat aplikasi ini jadi milikmu'}</p></div>
                </div>
                
                <div className="space-y-6">
                  {subscriptionTier === 'free' && (
                    <div className="p-4 bg-accent/10 border-2 border-dashed border-theme-border rounded-2xl flex items-center space-x-3 mb-4">
                      <i className={`${iconPrefix} fa-lock text-accent`}></i>
                      <p className="text-[9px] font-bold text-theme-text/70 uppercase leading-tight">
                        {t.language === 'en' ? 'Pro users can save theme changes. Free users can only preview.' : 'User Pro bisa simpan perubahan tema. User Free hanya bisa pratinjau.'}
                      </p>
                    </div>
                  )}
                  {/* Theme Palette */}
                  <div className={`space-y-3 ${settings.subscriptionTier !== 'pro' ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black uppercase text-theme-text/70 ml-1">{t.settings.theme_palette}</label>
                      {settings.subscriptionTier !== 'pro' && <span className="text-[8px] font-black uppercase bg-accent text-accent-text px-2 py-0.5 rounded-full shadow-theme-xs">PRO ONLY</span>}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {NEO_BRUTALIST_THEMES.map(palette => (
                        <button
                          key={palette.id}
                          type="button"
                          onClick={() => {
                            setThemeId(palette.id);
                            setAccentColor(palette.accent);
                          }}
                          className={`p-4 rounded-2xl border-2 border-theme-border transition-all text-left relative overflow-hidden ${themeId === palette.id ? 'ring-4 ring-offset-2 ring-accent shadow-theme' : 'bg-theme-card hover:scale-[1.02]'}`}
                          style={{ backgroundColor: palette.bg }}
                        >
                          <div className="relative z-10">
                            <p className="text-[10px] font-black uppercase" style={{ color: palette.text }}>{t.language === 'en' ? palette.nameEn : palette.name}</p>
                            <div className="flex space-x-1 mt-2">
                              <div className="w-4 h-4 rounded-full border border-black/20" style={{ backgroundColor: palette.accent }}></div>
                              <div className="w-4 h-4 rounded-full border border-black/20" style={{ backgroundColor: palette.secondary }}></div>
                              <div className="w-4 h-4 rounded-full border border-black/20" style={{ backgroundColor: palette.cardBg }}></div>
                            </div>
                          </div>
                          {themeId === palette.id && (
                            <div className="absolute top-2 right-2 w-5 h-5 bg-accent text-accent-text rounded-full flex items-center justify-center border-2 border-theme-border shadow-theme-sm">
                              <i className={`${iconPrefix} fa-check text-[8px]`}></i>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accent Color */}
                  <div className={`space-y-3 ${settings.subscriptionTier !== 'pro' ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black uppercase text-theme-text/70 ml-1">{t.settings.accent_color}</label>
                      {settings.subscriptionTier !== 'pro' && <span className="text-[8px] font-black uppercase bg-accent text-accent-text px-2 py-0.5 rounded-full shadow-theme-xs">PRO ONLY</span>}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {['#6366f1', '#fb7185', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4', '#1a1a1a'].map(color => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setAccentColor(color)}
                          className={`w-10 h-10 rounded-full border-2 border-theme-border transition-all ${accentColor === color ? 'scale-125 shadow-theme-sm' : 'hover:scale-110'}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                      <div className="relative">
                        <input 
                          type="color" 
                          value={accentColor} 
                          onChange={e => setAccentColor(e.target.value)}
                          className="w-10 h-10 rounded-full border-2 border-theme-border cursor-pointer opacity-0 absolute inset-0"
                        />
                        <div 
                          className="w-10 h-10 rounded-full border-2 border-theme-border flex items-center justify-center bg-theme-card"
                          style={{ borderColor: accentColor }}
                        >
                          <i className={`${iconPrefix} fa-plus text-xs`}></i>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Font Family */}
                  <div className={`space-y-3 ${settings.subscriptionTier !== 'pro' ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black uppercase text-theme-text/70 ml-1">{t.settings.font_family}</label>
                      {settings.subscriptionTier !== 'pro' && <span className="text-[8px] font-black uppercase bg-accent text-accent-text px-2 py-0.5 rounded-full shadow-theme-xs">PRO ONLY</span>}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'sans', label: t.settings.font_sans, font: 'font-sans' },
                        { id: 'serif', label: t.settings.font_serif, font: 'font-serif' },
                        { id: 'mono', label: t.settings.font_mono, font: 'font-mono' },
                        { id: 'playful', label: t.settings.font_playful, font: 'font-playful' },
                        settings.subscriptionTier === 'pro' ? { id: 'inter', label: 'Inter Minimalist', font: 'font-inter' } : null,
                        settings.subscriptionTier === 'pro' ? { id: 'jakarta', label: 'Plus Jakarta', font: 'font-jakarta' } : null,
                        settings.subscriptionTier === 'pro' ? { id: 'outfit', label: 'Outfit Modern', font: 'font-outfit' } : null
                      ].map(f => ( f &&
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFontFamily(f.id as any)}
                          className={`p-3 rounded-xl border-2 border-theme-border text-[10px] font-black uppercase transition-all ${fontFamily === f.id ? 'bg-theme-secondary shadow-theme-sm' : 'bg-theme-bg opacity-80'} ${f.font}`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                  <div className="flex items-center space-x-4">
                    <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm"><i className={`${iconPrefix} fa-server text-2xl text-accent`}></i></div>
                    <div><h3 className="text-sm font-black uppercase text-theme-text">API & Infrastruktur AI</h3><p className="text-[10px] font-bold text-theme-text/70 uppercase">Dikelola oleh Administrator</p></div>
                  </div>
                  
                  <div className="p-6 bg-theme-bg border-2 border-theme-border rounded-2xl shadow-theme-sm flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase text-theme-text">Status API</p>
                      <p className="text-[10px] font-bold text-theme-text/60">
                        Anda menggunakan pool API <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase ml-1 ${subscriptionTier === 'pro' ? 'bg-retro-yellow text-retro-black' : 'bg-theme-secondary text-theme-text'}`}>{subscriptionTier} TIER</span>
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-full border border-emerald-500/30 flex items-center justify-center bg-emerald-500/10">
                      <i className="fa-solid fa-check text-emerald-500"></i>
                    </div>
                  </div>

                  <div className="p-4 bg-theme-secondary/50 rounded-xl border border-theme-border/50">
                    <p className="text-[10px] font-bold text-theme-text/60 text-center">
                      Semua konfigurasi API Key (Gemini, Groq, OpenRouter, Cohere) kini dikelola secara terpusat oleh Admin untuk menjamin keamanan dan stabilitas.
                    </p>
                  </div>
                </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 bg-theme-secondary border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm overflow-hidden">
                    <img src="/icon.png" alt="App Icon" className="w-12 h-12 object-contain" />
                  </div>
                  <div><h3 className="text-sm font-black uppercase text-theme-text">{t.settings.install_app}</h3><p className="text-[10px] font-bold text-theme-text/70 uppercase">{t.language === 'en' ? 'Install direkapin on your device' : 'Install direkapin di perangkatmu'}</p></div>
                </div>
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/60">Jadikan direkapin sebagai aplikasi mandiri untuk akses lebih cepat dan pengalaman layar penuh.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <button 
                        type="button" 
                        onClick={() => {
                          if (showInstallBtn) {
                            handleInstallApp();
                          } else {
                            alert(t.language === 'en' ? "Install prompt is not ready. Please tap the 3-dots menu in your browser and select 'Add to Home Screen' or 'Install App'." : "Prompt instalasi belum tersedia. Silakan ketuk menu 3-titik di browser Anda dan pilih 'Tambahkan ke Layar Utama' atau 'Instal Aplikasi'.");
                          }
                        }}
                        className={`w-full py-4 border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm transition-all flex items-center justify-center space-x-2 ${showInstallBtn ? 'bg-theme-secondary text-theme-text hover:shadow-none hover:translate-x-1 hover:translate-y-1' : 'bg-theme-bg text-theme-text hover:bg-theme-card'}`}
                      >
                        <i className={`${iconPrefix} fa-download`}></i>
                        <span>{showInstallBtn ? (t.language === 'en' ? 'Install PWA' : 'Install PWA') : (t.language === 'en' ? 'Install via Browser' : 'Install (Menu Browser)')}</span>
                      </button>
                      <p className="text-[7px] font-bold text-theme-text/50 text-center uppercase">Instalasi aplikasi web progresif</p>
                    </div>
                    <div className="space-y-2">
                      <button 
                        type="button" 
                        onClick={() => {
                          const blob = new Blob([`[InternetShortcut]\nURL=${window.location.origin}\nIconIndex=0`], { type: 'text/plain' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'direkapin.url';
                          a.click();
                        }}
                        className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2 text-theme-text"
                      >
                        <i className={`${iconPrefix} fa-file-arrow-down text-accent`}></i>
                        <span>{t.language === 'en' ? 'Download Shortcut' : 'Unduh Shortcut'}</span>
                      </button>
                      <p className="text-[7px] font-bold text-theme-text/50 text-center uppercase">File shortcut untuk desktop</p>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <button 
                        type="button" 
                        onClick={() => {
                          const blob = new Blob([`[InternetShortcut]\nURL=${window.location.origin}/?mode=live\nIconIndex=0`], { type: 'text/plain' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'direkapin-live.url';
                          a.click();
                        }}
                        className="w-full py-4 bg-accent text-white border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-2"
                      >
                        <i className={`${iconPrefix} fa-microphone`}></i>
                        <span>{t.language === 'en' ? 'Live Voice Shortcut' : 'Shortcut Mode Bicara'}</span>
                      </button>
                      <p className="text-[7px] font-bold text-theme-text/50 text-center uppercase">Akses langsung ke mode bicara AI</p>
                    </div>
                  </div>
                  
                  <div className="p-4 bg-theme-secondary/10 border-2 border-dashed border-theme-secondary rounded-2xl space-y-3">
                    <p className="text-[10px] font-black uppercase text-theme-text flex items-center">
                      <i className={`${iconPrefix} fa-mobile-screen mr-2`}></i>
                      {t.language === 'en' ? 'Mobile App Installation' : 'Instalasi Aplikasi di HP'}
                    </p>
                    <div className="space-y-2 text-[9px] font-bold text-theme-text/60 leading-relaxed">
                      <p>• <strong className="text-theme-text">Android:</strong> {t.language === 'en' ? 'Tap menu ⋮ and select "Install app" or "Add to home screen".' : 'Klik menu ⋮ lalu pilih "Install aplikasi" atau "Tambahkan ke layar utama".'}</p>
                      <p>• <strong className="text-theme-text">iOS (iPhone):</strong> {t.language === 'en' ? 'Tap Share button (square with arrow) and select "Add to Home Screen".' : 'Klik tombol Share (kotak dengan panah atas) lalu pilih "Add to Home Screen".'}</p>
                      <div className="mt-2 p-2 bg-theme-bg rounded-lg border border-theme-border">
                        <p className="text-accent font-black uppercase text-[8px] mb-1">💡 {t.language === 'en' ? 'Pro Tip for 2 Apps:' : 'Tips 2 Aplikasi:'}</p>
                        <p>{t.language === 'en' ? 'To have a separate Live Chat icon, open the Live Chat menu first, then perform "Add to Home Screen" again!' : 'Untuk punya ikon Live Chat terpisah, buka menu Live Chat dulu, baru lakukan "Add to Home Screen" lagi!'}</p>
                      </div>
                    </div>
                  </div>

                  {!showInstallBtn && (
                    <p className="text-[8px] font-black text-theme-text/40 uppercase text-center italic">Tips: Jika tombol tidak aktif, gunakan menu "Add to Home Screen" di browser Anda.</p>
                  )}
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm">
                    <i className={`${iconPrefix} fa-calculator text-2xl text-accent`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-theme-text">{t.language === 'en' ? 'Accounting Health' : 'Kesehatan Akuntansi'}</h3>
                    <p className="text-[10px] font-bold text-theme-text/70 uppercase">{t.language === 'en' ? 'Fix balance & transaction sync' : 'Perbaiki sinkronisasi saldo & transaksi'}</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                    {t.language === 'en' 
                      ? 'Use this feature if you notice discrepancies between transaction history and displayed balances. The system will update internal logic to prevent future drifts.'
                      : 'Gunakan fitur ini jika Anda merasa ada selisih antara riwayat transaksi dan saldo yang ditampilkan. Sistem akan memperbarui logika internal untuk mencegah selisih di masa depan.'}
                  </p>
                  <button 
                    type="button"
                    onClick={handleReconcile}
                    disabled={isReconciling}
                    className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-3 text-theme-text"
                  >
                    {isReconciling ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-wand-magic-sparkles text-lg text-accent`}></i>}
                    <span>{t.language === 'en' ? 'Reconcile System' : 'Sinkronkan Ulang Sistem'}</span>
                  </button>
                  {reconcileResult && (
                    <div className={`p-4 border-2 border-theme-border rounded-2xl text-[10px] text-center font-bold ${reconcileResult.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {reconcileResult.msg}
                    </div>
                  )}
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm">
                    <i className={`${iconPrefix} fa-file-medical text-2xl text-rose-500`}></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase text-theme-text">{t.language === 'en' ? 'Data Integrity Repair' : 'Perbaikan Integritas Data'}</h3>
                    <p className="text-[10px] font-bold text-theme-text/70 uppercase">{t.language === 'en' ? 'Restore missing accounts from history' : 'Pulihkan akun yang hilang dari riwayat'}</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <p className="text-xs font-bold text-theme-text/60 leading-relaxed">
                    {t.language === 'en' 
                      ? 'Scan all transactions and recreate any accounts that are referenced but missing. Use this if your accounts disappeared unexpectedly.'
                      : 'Scan semua transaksi dan buat ulang akun yang dirujuk tapi tidak ada di daftar. Gunakan jika akun Anda hilang secara tidak terduga.'}
                  </p>
                  <button 
                    type="button"
                    onClick={handleRepairData}
                    disabled={isRepairing}
                    className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all flex items-center justify-center space-x-3 text-theme-text"
                  >
                    {isRepairing ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : <i className={`${iconPrefix} fa-screwdriver-wrench text-lg text-rose-500`}></i>}
                    <span>{t.language === 'en' ? 'Repair Missing Accounts' : 'Perbaiki Akun yang Hilang'}</span>
                  </button>
                  {repairResult && (
                    <div className={`p-4 border-2 border-theme-border rounded-2xl text-[10px] text-center font-bold ${repairResult.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {repairResult.success 
                        ? (t.language === 'en' ? `Succesfully repaired ${repairResult.count} accounts!` : `Berhasil memperbaiki ${repairResult.count} akun!`)
                        : repairResult.msg}
                    </div>
                  )}
                </div>
              </section>

              <section className="bg-theme-card p-8 rounded-[40px] border-2 border-theme-border shadow-theme space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm"><i className={`${iconPrefix} fa-database text-2xl text-theme-text/70`}></i></div>
                  <div><h3 className="text-sm font-black uppercase text-theme-text">{t.language === 'en' ? 'Backup & Data' : 'Cadangan & Data'}</h3><p className="text-[10px] font-bold text-theme-text/70 uppercase">Kelola ekspor dan impor data manual</p></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <button type="button" onClick={() => financeService.exportBackup()} className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm flex flex-col items-center justify-center space-y-2 text-theme-text hover:bg-theme-secondary transition-all">
                      <i className={`${iconPrefix} fa-file-export text-lg text-accent`}></i>
                      <span>{t.settings.export_data}</span>
                    </button>
                    <p className="text-[7px] font-bold text-theme-text/50 text-center uppercase">Simpan ke file .json</p>
                  </div>
                  <div className="space-y-2">
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full py-4 bg-theme-bg border-2 border-theme-border rounded-2xl font-black text-[10px] uppercase shadow-theme-sm flex flex-col items-center justify-center space-y-2 text-theme-text hover:bg-theme-secondary transition-all">
                      <i className={`${iconPrefix} fa-file-import text-lg text-accent`}></i>
                      <span>{t.settings.import_data}</span>
                    </button>
                    <p className="text-[7px] font-bold text-theme-text/50 text-center uppercase">Pulihkan dari file .json</p>
                  </div>
                  <input type="file" ref={fileInputRef} onChange={handleImport} className="hidden" accept=".json" />
                </div>
              </section>

              <section className="bg-rose-500/10 p-8 rounded-[40px] border-2 border-theme-border shadow-theme-sm space-y-4">
                 <p className="text-[10px] font-bold text-theme-text/60">{t.language === 'en' ? 'Deleting the entire database will remove all transactions, accounts, and settings forever.' : 'Menghapus seluruh database akan menghilangkan semua transaksi, akun, dan pengaturan selamanya.'}</p>
                 <button type="button" onClick={onInitiateReset} className="w-full py-4 bg-rose-500 text-white border-2 border-theme-border rounded-2xl text-[10px] font-black uppercase shadow-theme active:bg-rose-700 transition-colors">{t.settings.reset_data}</button>
              </section>
            </div>
          )}
        </div>

        {/* Floating Save Button */}
        <div className="absolute bottom-6 right-6 z-50 flex flex-col items-end space-y-4">
          {saveError && (
            <div className="p-3 bg-rose-100 border-2 border-retro-rose rounded-xl text-[10px] font-black text-rose-700 uppercase flex items-center animate-in slide-in-from-right-4 shadow-theme-sm">
              <i className={`${iconPrefix} fa-circle-exclamation mr-2`}></i>
              {saveError}
            </div>
          )}
          <div className="relative group">
            <div className="absolute -top-12 left-0 right-0 text-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              <p className="text-[8px] font-black uppercase text-theme-text/40 animate-bounce">
                <i className={`${iconPrefix} fa-arrow-up mr-1`}></i> Swipe Up to Cancel
              </p>
            </div>
            <motion.div
              drag="y"
              dragConstraints={{ top: -100, bottom: 0 }}
              dragElastic={0.2}
              onDragEnd={(_, info) => {
                if (info.offset.y < -50) {
                  revertTheme();
                  onClose();
                }
              }}
              whileTap={{ scale: 0.95 }}
            >
              <button 
                type="button" 
                onClick={handleSave} 
                disabled={isSaving || (username !== settings.username && username.length > 0 && isUsernameAvailable === false)}
                className="px-8 h-16 bg-accent text-accent-text border-2 border-theme-border rounded-2xl flex items-center justify-center space-x-3 shadow-theme hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all disabled:opacity-50 disabled:shadow-none group"
                title={t.common.save}
              >
                {isSaving ? (
                  <i className={`${iconPrefix} fa-spinner fa-spin text-xl`}></i>
                ) : (
                  <>
                    <i className={`${iconPrefix} fa-floppy-disk text-xl group-hover:scale-110 transition-transform`}></i>
                    <span className="text-xs font-black uppercase tracking-widest">{t.language === 'en' ? 'Save Settings' : 'Simpan Pengaturan'}</span>
                  </>
                )}
              </button>
            </motion.div>
          </div>
        </div>
      </div>
    </div>

      {editingAccount && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[110] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-sm rounded-[32px] p-8 space-y-6 border-2 border-theme-border shadow-theme-lg">
            <h3 className="text-xl font-black uppercase text-theme-text">Edit Detail Akun</h3>
            <div className="space-y-1">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Account Name' : 'Nama Akun'}</label>
              <input type="text" value={editingAccount.name || ''} onChange={e => setEditingAccount({...editingAccount, name: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Account Type' : 'Tipe Akun'}</label>
              <select 
                value={editingAccount.type} 
                onChange={e => {
                  const newType = e.target.value as any;
                  if (editingAccount.type !== newType) {
                    setEditingAccount({...editingAccount, type: newType, coaCode: undefined});
                  }
                }} 
                className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text"
              >
                <option value="bank">{t.common.bank}</option>
                <option value="ewallet">{t.common.ewallet}</option>
                <option value="cash">{t.common.cash}</option>
                <option value="savings">{t.common.savings}</option>
                <option value="investment">{t.common.investment}</option>
                <option value="liability">{t.common.liability}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Current Balance' : 'Saldo Saat Ini'}</label>
              <div className="w-full bg-theme-bg/50 border-2 border-theme-border rounded-xl p-3 text-xs font-mono font-bold text-theme-text/60">
                {formatCurrency(Math.abs(editingAccount.balance))}
              </div>
              <p className="text-[7px] font-bold text-accent uppercase mt-1 leading-tight italic">
                {t.language === 'en' 
                  ? '* To change balance, use the "Opname" feature in the account list.' 
                  : '* Untuk mengubah saldo, gunakan fitur "Opname" di daftar akun.'}
              </p>
            </div>
            <div className="flex space-x-3">
               <button type="button" onClick={() => setEditingAccount(null)} className="flex-1 py-4 text-xs font-black uppercase text-theme-text/40">Batal</button>
               <button type="button" onClick={() => { 
                 setTempAccounts(prev => prev.map(a => a.id === editingAccount.id ? editingAccount : a)); 
                 setModifiedAccountIds(prev => new Set(prev).add(editingAccount.id));
                 setEditingAccount(null); 
               }} className="flex-[2] py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme">Simpan</button>
            </div>
          </div>
        </div>
      )}

      {opnameAccount && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[110] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-sm rounded-[32px] p-8 space-y-6 border-2 border-theme-border shadow-theme-lg">
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white border-2 border-theme-border shadow-theme-xs">
                <i className={`${iconPrefix} fa-scale-balanced`}></i>
              </div>
              <h3 className="text-xl font-black uppercase text-theme-text">{t.common.opname}</h3>
            </div>
            
            <div className="space-y-4">
              <div className="p-4 bg-theme-bg rounded-2xl border-2 border-theme-border space-y-2">
                <p className="text-[8px] font-black uppercase text-theme-text/50">{t.common.recorded_balance}</p>
                <p className="text-sm font-mono font-bold text-theme-text">{formatCurrency(Math.abs(opnameAccount.balance))}</p>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-theme-text/50 ml-1">{t.common.actual_balance}</label>
                <input 
                  type="text" 
                  autoFocus
                  value={formatValue(actualBalance)} 
                  onChange={e => setActualBalance(unformatValue(e.target.value))} 
                  className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-4 text-lg font-mono font-bold text-accent" 
                />
              </div>

              {actualBalance && (
                <div className="p-4 rounded-2xl border-2 border-dashed border-theme-border flex justify-between items-center">
                  <p className="text-[10px] font-black uppercase text-theme-text/50">{t.common.difference}</p>
                  <p className={`text-xs font-mono font-bold ${(parseFloat(actualBalance) - Math.abs(opnameAccount.balance)) === 0 ? 'text-theme-text/40' : (parseFloat(actualBalance) - Math.abs(opnameAccount.balance)) > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {(parseFloat(actualBalance) - Math.abs(opnameAccount.balance)) > 0 ? '+' : ''}
                    {formatCurrency(parseFloat(actualBalance) - Math.abs(opnameAccount.balance))}
                  </p>
                </div>
              )}
            </div>

            <div className="flex space-x-3">
               <button type="button" onClick={() => setOpnameAccount(null)} className="flex-1 py-4 text-xs font-black uppercase text-theme-text/40">{t.common.cancel}</button>
               <button 
                 type="button" 
                 onClick={() => { 
                   const newBalance = parseFloat(actualBalance) || 0;
                   const finalBalance = opnameAccount.type === 'liability' ? -newBalance : newBalance;
                   setTempAccounts(prev => prev.map(a => a.id === opnameAccount.id ? { ...a, balance: finalBalance } : a));
                   setModifiedAccountIds(prev => new Set(prev).add(opnameAccount.id));
                   setOpnameAccount(null); 
                 }} 
                 className="flex-[2] py-4 bg-emerald-500 text-white border-2 border-theme-border rounded-2xl font-black text-xs uppercase shadow-theme"
               >
                 {t.common.confirm}
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsModal;
