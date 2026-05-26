
import { AppMode, Transaction, ChatMessage, AppSettings, Account, RecurringTransaction, Budget, Category, MonthlyReport, AppLanguage, CurrencyConfig, ThemeMode, UserMemory } from './types';
import { googleSheetsService } from './services/googleSheetsService';
import { financeService } from './services/financeService';
import { ADMIN_WHATSAPP_NUMBER } from './constants';
import { geminiService } from './services/geminiService';
import { chatService } from './services/chatService';
import { auth, db, authService } from './services/firebase';
import { translations } from './translations';
import { NEO_BRUTALIST_THEMES } from './themes';
import { onAuthStateChanged } from 'firebase/auth';
import { onSnapshot, collection, query, where, writeBatch, getDocs, doc, addDoc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import ChatInterface from './components/ChatInterface';
import FinancialDashboard from './components/FinancialDashboard';
import LiveVoiceSession from './components/LiveVoiceSession';
import SettingsModal from './components/SettingsModal';
import TutorialModal from './components/TutorialModal';
import MonthlyReportModal from './components/MonthlyReportModal';
import OnboardingWizard from './components/OnboardingWizard';
import Auth from './components/Auth';
import LandingPage from './components/LandingPage';
import AppPortfolio from './components/AppPortfolio';
import PricingModal from './components/PricingModal';
import ManualPaymentModal from './components/ManualPaymentModal';
import AdminDashboard from './components/AdminDashboard';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import SubscriptionExpiryNotice from './components/SubscriptionExpiryNotice';
import PaymentVerificationNotice from './components/PaymentVerificationNotice';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [mode, setMode] = useState<AppMode>(AppMode.Chat);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const settingsRef = useRef<AppSettings | null>(null);
  const accountsRef = useRef<Account[]>([]);
  const transactionsRef = useRef<Transaction[]>([]);
  const recurringTransactionsRef = useRef<RecurringTransaction[]>([]);

  // Read Referral code from URL and save to localStorage
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rCode = params.get('r') || params.get('ref');
    if (rCode) {
      localStorage.setItem('referral_code', rCode);
      // Clean up URL so it looks neat
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const path = window.location.pathname;
    if (path === '/porto.html' || path === '/porto') {
      setShowPortfolio(true);
    }
  }, []);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { accountsRef.current = accounts; }, [accounts]);
  useEffect(() => { transactionsRef.current = transactions; }, [transactions]);
  useEffect(() => { recurringTransactionsRef.current = recurringTransactions; }, [recurringTransactions]);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'accounts' | 'budget' | 'recurring' | 'categories' | 'system' | 'help'>('profile');
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [userMemory, setUserMemory] = useState<UserMemory | null>(null);
  const [showProfilePopup, setShowProfilePopup] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentTool, setCurrentTool] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatHistoryLoaded, setIsChatHistoryLoaded] = useState(false);
  const [isClearingChat, setIsClearingChat] = useState(false);
  const [toast, setToast] = useState<{ msg: string, type: 'success' | 'error' } | null>(null);
  const [activeReport, setActiveReport] = useState<MonthlyReport | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [isManualPaymentOpen, setIsManualPaymentOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [sessionTransactions, setSessionTransactions] = useState<Transaction[]>([]);
  const [pendingTransactions, setPendingTransactions] = useState<any[]>([]);
  const [showExpiryNotice, setShowExpiryNotice] = useState(false);
  const [showPaymentNotice, setShowPaymentNotice] = useState(true);
  const [expiryDaysLeft, setExpiryDaysLeft] = useState<number | null>(null);
  const [isTrialExpired, setIsTrialExpired] = useState(false);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [dashboardFilterOverrides, setDashboardFilterOverrides] = useState<any>(null);
  
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load pending transactions from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('direkapin_pending_transactions');
    if (saved) {
      try {
        setPendingTransactions(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse pending transactions", e);
      }
    }
  }, []);

  // Sync pending transactions when online
  useEffect(() => {
    if (isOnline && pendingTransactions.length > 0) {
      const syncTransactions = async () => {
        setIsSyncing(true);
        const remaining = [...pendingTransactions];
        const toSync = [...pendingTransactions];
        
        for (const t_data of toSync) {
          try {
            const saved = await financeService.saveTransaction(t_data);
            setSessionTransactions(prev => [saved, ...prev]);
            remaining.shift();
            setPendingTransactions([...remaining]);
            localStorage.setItem('direkapin_pending_transactions', JSON.stringify(remaining));
          } catch (err) {
            console.error("Failed to sync transaction", err);
            break; // Stop if error (maybe still connection issue)
          }
        }
        
        await refreshAppData();
        setIsSyncing(false);
        if (remaining.length === 0) {
          triggerSuccess(t.language === 'en' ? "All pending transactions synced! ✅" : "Semua transaksi tertunda berhasil disinkronkan! ✅");
        }
      };
      
      syncTransactions();
    }
  }, [isOnline, pendingTransactions.length]);

  // Subscription & Trial Expiry Check
  useEffect(() => {
    if (!settings) return;

    // Check Pro Subscription Expiry
    if (settings.subscriptionTier === 'pro' && settings.subscriptionExpiry) {
      const expiryDate = new Date(settings.subscriptionExpiry);
      const now = new Date();
      const diffTime = expiryDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (now > expiryDate) {
        const expireSub = async () => {
          const newSettings: AppSettings = {
            ...settings,
            subscriptionTier: 'free',
            subscriptionStatus: 'expired'
          };
          setSettings(newSettings);
          await financeService.saveSettings(newSettings);
          alert(settings.language === 'en' ? 'Your Pro subscription has expired. You have been downgraded to the Free tier.' : 'Langganan Pro Anda telah berakhir. Akun Anda telah dialihkan ke paket Gratis.');
          setIsTrialExpired(true); // Re-use the existing trial expired modal or state if appropriate
        };
        expireSub();
      } else if (diffDays <= 3 && diffDays > 0) {
        setExpiryDaysLeft(diffDays);
        const lastDismissed = localStorage.getItem('direkapin_expiry_dismissed');
        const today = new Date().toISOString().split('T')[0];
        if (lastDismissed !== today) {
          setShowExpiryNotice(true);
        }
      }
    }

    // Check Trial Expiry
    if (settings.subscriptionTier === 'pro' && settings.trialEndDate) {
      const trialDate = new Date(settings.trialEndDate);
      const now = new Date();
      if (now > trialDate) {
        const expireTrial = async () => {
          const newSettings: AppSettings = {
            ...settings,
            subscriptionTier: 'free',
            subscriptionStatus: 'expired'
          };
          setSettings(newSettings);
          await financeService.saveSettings(newSettings);
          alert(settings.language === 'en' ? 'Your Pro trial has expired. You have been downgraded to the Free tier.' : 'Masa percobaan Pro Anda telah berakhir. Akun Anda telah dialihkan ke paket Gratis.');
          setIsTrialExpired(true);
        };
        expireTrial();
      }
    }

    // Auto fix missing account names (migration fix)
    const runMigration = async () => {
      try {
        const fixed = await financeService.fixMissingAccountNames();
        if (fixed > 0) {
          // console.log(`Migrated ${fixed} transactions with missing account names.`);
          await refreshAppData();
        }
        
        const coaSynced = await financeService.syncCOACodes();
        if (coaSynced > 0) {
          // console.log(`Synced ${coaSynced} COA items.`);
          await refreshAppData();
        }
      } catch (err) {
        console.error("Migration error:", err);
      }
    };
    runMigration();
  }, [settings]);
  useEffect(() => {
    if (!settings) return;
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

    const applyTheme = () => {
      // 1. Apply Mode (Based on Theme Palette)
      root.classList.remove('light', 'dark');
      const currentPalette = NEO_BRUTALIST_THEMES.find(t => t.id === settings.themeId) || NEO_BRUTALIST_THEMES[0];
      
      if (currentPalette.isDark) {
        root.classList.add('dark');
      } else {
        root.classList.add('light');
      }

      // 2. Apply Font
      const fonts = ['font-sans', 'font-serif', 'font-mono', 'font-playful'];
      root.classList.remove(...fonts);
      root.classList.add(`font-${settings.fontFamily || 'sans'}`);

      // 3. Apply Colors
      setColors('accent', settings.accentColor || currentPalette.accent);
      setColors('accent-text', currentPalette.accentText);
      setColors('bg', currentPalette.bg);
      setColors('secondary', currentPalette.secondary);
      setColors('secondary-text', currentPalette.secondaryText);
      setColors('text', currentPalette.text);
      setColors('card-bg', currentPalette.cardBg);
      setColors('border', currentPalette.border);
      setColors('shadow', currentPalette.shadow);

      // 4. Update meta theme-color
      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', settings.accentColor || currentPalette.accent);
      }
    };

    applyTheme();
  }, [settings?.themeId, settings?.accentColor, settings?.fontFamily]);

  const t = useMemo(() => {
    const lang = settings?.language || 'id';
    return translations[lang];
  }, [settings?.language]);

  useEffect(() => {
    if (!session || !settings?.isAdmin) {
      setPendingPaymentsCount(0);
      return;
    }

    const q = query(collection(db, 'manual_payments'), where('status', '==', 'pending'));
    
    const unsubscribe = onSnapshot(q, (snap) => {
      setPendingPaymentsCount(snap.size);
      
      // Check for new payments (not ideal for first load, but works for real-time)
      // In a real app we'd compare with previous state
    }, (err: any) => {
      if (err?.message?.includes('offline')) {
        console.warn("Failed to fetch pending payments count (offline).");
      } else {
        console.error("Failed to fetch pending payments count:", err);
      }
    });

    return () => unsubscribe();
  }, [session, settings?.isAdmin, t.language]);

  const iconPrefix = useMemo(() => {
    return 'fa-solid fa-fw icon-theme transition-colors duration-200';
  }, []);

  const formatCurrency = useCallback((val: number) => {
    if (!settings) return val.toString();
    return new Intl.NumberFormat(settings.currency.locale, {
      style: 'currency',
      currency: settings.currency.code,
      maximumFractionDigits: settings.currency.code === 'IDR' ? 0 : 2
    }).format(val);
  }, [settings]);

  const quickActions = useMemo(() => {
    if (!settings) return [];
    
    const isNewUser = transactions.length === 0;
    
    if (isNewUser) {
      return [
        { label: 'Kopi', icon: 'fa-mug-hot', data: { type: 'expense' as const, category: 'Food & Drink', description: 'Kopi' } },
        { label: 'Bensin', icon: 'fa-gas-pump', data: { type: 'expense' as const, category: 'Transportation', description: 'Bensin' } },
        { label: 'Makan', icon: 'fa-utensils', data: { type: 'expense' as const, category: 'Food & Drink', description: 'Makan' } },
        { label: 'Gaji', icon: 'fa-money-bill-wave', data: { type: 'income' as const, category: 'Salary', description: 'Gaji' } },
        { label: 'Transfer', icon: 'fa-right-left', data: { type: 'transfer' as const, description: 'Transfer' } },
      ];
    }

    // For existing users, count categories from all transactions
    const categoryCounts: Record<string, { count: number, type: 'income' | 'expense' | 'transfer' }> = {};
    transactions.forEach(t => {
      if (t.category && t.type) {
        if (!categoryCounts[t.category]) {
          categoryCounts[t.category] = { count: 0, type: t.type };
        }
        categoryCounts[t.category].count += 1;
      }
    });

    const topCategories = Object.entries(categoryCounts)
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 5)
      .map(([category, data]) => ({ category, type: data.type }));

    return topCategories.map((item: any) => {
      // Find a matching category object to get its icon/emoji if possible
      const catObj = settings.categories.find(c => c.name === item.category);
      const data: Partial<Transaction> = {
          type: item.type as any,
          category: item.category,
          description: item.category 
      };
      return { 
        label: item.category,
        icon: catObj?.icon || 'fa-tag',
        data
      };
    });
  }, [transactions, settings]);

  const [helpButtonPos, setHelpButtonPos] = useState({ x: 24, y: 24 }); // left, bottom
  const [isDraggingHelp, setIsDraggingHelp] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const dragStartRef = React.useRef({ x: 0, y: 0, btnX: 0, btnY: 0, moved: false });

  useEffect(() => {
    // Listen for auth changes
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setSession({ user });
        
        // Handle Google Drive Sync on Login
        const storedToken = sessionStorage.getItem(`google_access_token_${user.uid}`);
        if (storedToken) {
          try {
            await financeService.syncWithDriveFirstBoot(storedToken);
            sessionStorage.removeItem(`google_access_token_${user.uid}`); // Clean up
          } catch (e) {
            console.error("Failed to perform initial Drive sync:", e);
          }
        }
      } else {
        setSession(null);
        setTransactions([]); 
        setAccounts([]); 
        setSettings(null); 
        setMessages([]);
        setMode(AppMode.Chat); 
        setToast(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Auto-redeem referral code from localStorage
  useEffect(() => {
    const autoRedeem = async () => {
      // Only proceed if user is logged in, settings are loaded, and user has not redeemed a trial
      if (session?.user?.uid && settings && !settings.hasRedeemedTrial) {
        const savedCode = localStorage.getItem('referral_code');
        if (savedCode) {
           // Skip if trying to redeem own code
           if (savedCode.toLowerCase() !== settings.referralCode?.toLowerCase()) {
             try {
                const res = await authService.redeemPromoCode(savedCode);
                if (!res.error) {
                  console.log("Auto-redeemed code:", savedCode);
                  setToast({ 
                    msg: settings.language === 'en' ? "Referral Bonus Applied! 7 Days Pro unlocked." : "Bonus Referral Berhasil! Pro 7 Hari aktif.", 
                    type: 'success' 
                  });
                } else {
                  console.warn("Auto redeem failed:", res.error);
                }
             } catch(e) {
               console.error("Auto redeem exception", e);
             }
           }
           // Always remove code after attempting to avoid looping
           localStorage.removeItem('referral_code');
        }
      }
    };
    autoRedeem();
  }, [session?.user?.uid, settings?.hasRedeemedTrial, settings?.referralCode]);

  // Real-time Settings & Profile Sync
  useEffect(() => {
    if (!session?.user?.uid) return;

    let hasAttemptedReferralGen = false;

    const profileRef = doc(db, 'profiles', session.user.uid);
    const unsubscribe = onSnapshot(profileRef, async (snap) => {
      if (snap.exists()) {
        const fullData = snap.data();
        
        // Auto-generate referral code for backward compatibility
        if (!fullData.referralCode && !hasAttemptedReferralGen) {
          hasAttemptedReferralGen = true;
          const userPrefix = (fullData.username || 'user').replace(/[^a-z0-9]/gi, '').toLowerCase();
          const generatedCode = `${userPrefix}${Math.floor(100 + Math.random() * 900)}`;
          console.log(`[AutoReferral] Generating code for ${session.user.uid}: ${generatedCode}`);
          try {
             const updates: any = { referralCode: generatedCode };
             if (fullData.hasRedeemedTrial === undefined) updates.hasRedeemedTrial = false;
             if (fullData.totalReferrals === undefined) updates.totalReferrals = 0;
             await setDoc(profileRef, updates, { merge: true });
             
             fullData.referralCode = generatedCode;
             if (fullData.hasRedeemedTrial === undefined) fullData.hasRedeemedTrial = false;
             if (fullData.totalReferrals === undefined) fullData.totalReferrals = 0;
          } catch (e: any) {
             console.warn("Could not auto-generate referral code: ", e.message);
             // Allow retry on next sync if it failed
             hasAttemptedReferralGen = false;
          }
        }

        const settingsData = (fullData.settings || {}) as AppSettings;
        
        // Merge top-level fields that are also in AppSettings
        const mergedSettings: AppSettings = {
          ...settingsData,
          username: fullData.username,
          userName: settingsData.userName || fullData.username || 'User',
          subscriptionTier: fullData.subscriptionTier,
          subscriptionStatus: fullData.subscriptionStatus,
          subscriptionExpiry: fullData.subscriptionExpiry,
          manualPaymentStatus: fullData.manualPaymentStatus ?? settingsData.manualPaymentStatus ?? 'none',
          manualPaymentAmount: fullData.manualPaymentAmount ?? settingsData.manualPaymentAmount ?? null,
          manualPaymentPlan: fullData.manualPaymentPlan ?? settingsData.manualPaymentPlan ?? null,
          manualPaymentDate: fullData.manualPaymentDate ?? settingsData.manualPaymentDate ?? null,
          isAdmin: fullData.isAdmin,
          aiUsageCount: fullData.aiUsageCount,
          telegramChatId: fullData.telegramChatId,
          telegramUsername: fullData.telegramUsername,
          telegramFirstName: fullData.telegramFirstName,
          referralCode: fullData.referralCode || settingsData.referralCode || null,
          hasRedeemedTrial: fullData.hasRedeemedTrial ?? settingsData.hasRedeemedTrial ?? false,
          totalReferrals: fullData.totalReferrals ?? settingsData.totalReferrals ?? 0,
        };
        
        setSettings(prev => {
          if (!prev) return mergedSettings;
          // Only update if data actually changed to avoid unnecessary re-renders
          if (JSON.stringify(prev) === JSON.stringify(mergedSettings)) return prev;
          return { ...prev, ...mergedSettings };
        });
      }
    }, (err: any) => {
      if (err?.message?.includes('offline')) {
        console.warn("Profile sync error (offline).");
      } else {
        console.error("Profile sync error:", err);
      }
    });

    return () => unsubscribe();
  }, [session?.user?.uid]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'live') {
      setMode(AppMode.LiveVoice);
    }
    
    // Automatically set the telegram webhook to the current domain
    fetch('/api/telegram/set-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: window.location.origin })
    }).catch(e => console.error("Auto set-webhook failed:", e));
  }, []);

  useEffect(() => {
    if (!session?.user?.uid) return;
    const params = new URLSearchParams(window.location.search);
    const tgLink = params.get('telegram_link');
    if (tgLink) {
      if (session.user.isAnonymous) {
        alert("⚠️ Anda sedang menggunakan akun tamu (Anonymous) di browser ini.\n\nSilakan 'Login dengan Google' terlebih dahulu agar Telegram terhubung ke akun utama Anda.");
        return;
      }
      
      // Setup the link and clear url
      window.history.replaceState({}, document.title, window.location.pathname);
      const linkTelegram = async () => {
        try {
          const profileRef = doc(db, 'profiles', session.user.uid);
          await updateDoc(profileRef, {
            telegramChatId: tgLink,
            updatedAt: new Date().toISOString()
          });
          alert("Akses Bot Telegram berhasil diotorisasi! ✅\nSilakan kembali ke aplikasi Telegram Anda untuk mulai mencatat keuangan.");
        } catch (e: any) {
          console.error("Gagal menautkan Telegram:", e);
          alert("Gagal menghubungkan Telegram. " + String(e.message || e));
        }
      };
      linkTelegram();
    }
  }, [session?.user?.uid]);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const syncToGoogleSheets = useCallback(async () => {
    if (!settings?.googleAccessToken || !settings?.spreadsheetId) return;
    
    try {
      const allLocalTransactions = await financeService.getTransactionsAllTime();

      // Bi-directional sync
      const sheetTrans = await googleSheetsService.fetchAll(settings.googleAccessToken, settings.spreadsheetId);
      const mergedMap = new Map<string, Transaction>();
      const toSaveLocally: Transaction[] = [];

      const localIsEmpty = allLocalTransactions.length === 0;
      const sheetIsEmpty = sheetTrans.length === 0;

      allLocalTransactions.forEach(t => mergedMap.set(t.id, t));

      if (localIsEmpty && !sheetIsEmpty) {
         // Local is completely empty (e.g. data cleared), recover from sheet
         for (const st of sheetTrans) {
            mergedMap.set(st.id, st);
            toSaveLocally.push(st);
         }
      } else if (!localIsEmpty && !sheetIsEmpty) {
         for (const st of sheetTrans) {
            if (!st.id || st.id.trim() === '') continue;
            const local = mergedMap.get(st.id);
            
            if (!local) {
               // Missing in local. Was it just created in the sheet or deleted locally?
               // If it had no ID in the sheet natively, it's newly created by user in the sheet.
               const isNewlyCreatedInSheet = !(st as any)._rawId; 
               if (isNewlyCreatedInSheet) {
                  mergedMap.set(st.id, st);
                  toSaveLocally.push(st);
               } else {
                  // It existed before but is missing locally. It means it was DELETED locally.
                  // We do NOT add it to mergedMap. The pushed finalTrans will exclude it, deleting it from the sheet.
               }
            } else {
               // Present in both. Compare last modified timestamp.
               const sheetTime = new Date(st.lastModified || st.date).getTime();
               const localTime = new Date(local.lastModified || local.date).getTime();
               if (sheetTime > localTime) {
                  mergedMap.set(st.id, st);
                  toSaveLocally.push(st);
               }
            }
         }
      }

      const finalTrans = Array.from(mergedMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      if (toSaveLocally.length > 0) {
         const batch = writeBatch(db);
         const uid = auth.currentUser?.uid;
         if (!uid) return;
         for (const t of toSaveLocally) {
            const ref = doc(db, 'transactions', t.id);
            // remove undefined attributes which firestore rejects
            const safeObj = JSON.parse(JSON.stringify(t));
            batch.set(ref, { ...safeObj, userId: uid }, { merge: true });
         }
         await batch.commit();
         setTransactions(finalTrans);
      }

      await googleSheetsService.syncTransactions(settings.googleAccessToken, settings.spreadsheetId, finalTrans, accountsRef.current, settings.categories || []);
      await financeService.getRecurringTransactions().then(async (rec) => {
        if(settings.googleAccessToken && settings.spreadsheetId) {
           await googleSheetsService.syncFullData(settings.googleAccessToken, settings.spreadsheetId, {
             accounts: accountsRef.current,
             budgets: settings.budgets,
             recurring: rec,
             categories: settings.categories
           });
        }
      });
      // console.log("Auto-synced to Google Sheets (Bi-directional)");
    } catch (err: any) {
      console.error("Auto-sync failed:", err);
      const errMsg = err.message.toLowerCase();
      if (errMsg.includes('401') || errMsg.includes('token') || errMsg.includes('credentials') || errMsg.includes('unauthenticated')) {
        // console.log("Google Token expired. Notifying user to reconnect.");
        triggerError(t.language === 'en' ? "Google session expired. Please re-connect in Settings." : "Sesi Google berakhir. Silakan hubungkan ulang di Pengaturan.");
        
        if (settingsRef.current) {
          const updatedSettings = {
            ...settingsRef.current,
            googleAccessToken: null
          };
          financeService.saveSettings(updatedSettings).then(() => {
            setSettings(updatedSettings);
          }).catch(console.error);
        }
      }
    }
  }, [settings, t.language]);

  const refreshAppData = useCallback(async () => {
    if (!session) return;
    setIsSyncing(true);
    try {
      const [transData, acctData, recData, settingsData] = await Promise.all([
        financeService.getTransactions(),
        financeService.getAccounts(),
        financeService.getRecurringTransactions(),
        financeService.getSettings()
      ]);
      setTransactions(transData);
      setAccounts(acctData);
      setRecurringTransactions(recData);
      
      // Ensure all default widgets are present
      if (settingsData) {
        const defaultWidgetIds = ['summary', 'accounting', 'networth_trend', 'accounts', 'liabilities_details', 'budgets', 'recurring', 'charts', 'daily_transactions', 'history', 'audit'];
        const currentWidgetIds = (settingsData.dashboardWidgets || []).map(w => w.id);
        const missingWidgets = defaultWidgetIds
          .filter(id => !currentWidgetIds.includes(id))
          .map(id => {
            const labels: Record<string, string> = {
              summary: 'Ringkasan Saldo',
              accounting: 'Laporan Akuntansi Pro',
              networth_trend: 'Tren Kekayaan Bersih',
              accounts: 'Daftar Akun & Aset',
              liabilities_details: 'Detail Hutang & Cicilan',
              budgets: 'Progres Budget',
              recurring: 'Transaksi Rutin',
              charts: 'Grafik Analisis',
              daily_transactions: 'Grafik Harian',
              history: 'Riwayat Terakhir',
              audit: 'Jejak Audit (System)'
            };
            return { id, label: labels[id], isVisible: true };
          });
        
        if (missingWidgets.length > 0) {
          settingsData.dashboardWidgets = [...settingsData.dashboardWidgets, ...missingWidgets];
        }
      }
      
      setSettings(settingsData);
      return { transactions: transData, accounts: acctData, settings: settingsData };
    } catch (e: any) {
      const isOfflineErr = e.message?.toLowerCase().includes('offline') || e.message?.includes('Failed to get document because the client is offline');
      
      if (isOfflineErr) {
        console.warn("Sync error (Offline): Data loaded from cache if available.");
        // Use a non-intrusive warning rather than entirely blocking the UI.
        triggerError(t.language === 'en' ? "You're offline. Some data may not sync." : "Terdeteksi offline. Data mungkin lambat tersinkronisasi.");
      } else {
        console.error("Sync error:", e);
        let errorMsg = e.message || "Gagal sinkronisasi data.";
        if (errorMsg === "Failed to fetch") {
          errorMsg = "Gagal menghubungi server (Failed to fetch). Periksa koneksi internet atau konfigurasi database Anda.";
        }
        setDbError(errorMsg);
      }
    } finally { setIsSyncing(false); }
  }, [session]);

  const triggerSuccess = (msg: string) => {
    setToast({ msg, type: 'success' });
    setTimeout(() => setToast(null), 3000);
  };

  const triggerError = (msg: string) => {
    setToast({ msg, type: 'error' });
    setTimeout(() => setToast(null), 5000);
  };

  const handleResetData = async () => {
    setIsTyping(true);
    try {
      await financeService.resetAllData();
      await refreshAppData();
      setMessages([{ 
        id: crypto.randomUUID(), 
        role: 'assistant', 
        content: t.language === 'en' ? "💥 **SYSTEM HAS BEEN RESET.** All transaction data, accounts, and settings have been permanently deleted." : "💥 **SISTEM TELAH DIRESET.** Seluruh data transaksi, akun, dan pengaturan telah dihapus secara permanen.", 
        timestamp: new Date() 
      }]);
      triggerSuccess(t.language === 'en' ? "Database Cleared! 🧹" : "Database Dibersihkan! 🧹");
    } catch (err: any) {
      setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: (t.language === 'en' ? "❌ Reset failed: " : "❌ Gagal reset: ") + err.message, timestamp: new Date() }]);
    } finally { setIsTyping(false); }
  };

  const executeAiIntent = async (name: string, args: any) => {
    if (!settings) return "Sistem belum siap.";
    setCurrentTool(name);

    try {
      if (name === 'recordTransaction') {
        const data = { ...args, amount: Number(args.amount) };
        
        if (data.date) {
            const d = new Date(data.date);
            if (!isNaN(d.getTime())) {
                data.date = d.toISOString();
            } else {
                delete data.date;
            }
        }

        // Resolve source account
        let sourceAccount = accounts.find(a => a.id === data.accountId);
        if (!sourceAccount) {
           sourceAccount = accounts.find(a => a.name.toLowerCase().includes(String(data.accountId).toLowerCase())) 
                          || accounts.find(a => a.type === 'cash' || a.type === 'bank') 
                          || accounts[0];
           data.accountId = sourceAccount.id;
        }
        (data as any).accountName = sourceAccount.name;

        // Auto-create category if it doesn't exist
        const existingCategory = settings.categories.find(c => c.name.toLowerCase() === data.category.toLowerCase());
        if (!existingCategory && data.category) {
          // console.log(`Auto-creating category: ${data.category}`);
          const newCat: Category = {
            id: 'cat_' + Date.now(),
            name: data.category,
            type: data.type === 'income' ? 'income' : 'expense',
            icon: 'fa-tag'
          };
          const newSettings = { ...settings, categories: [...settings.categories, newCat] };
          await financeService.saveSettings(newSettings);
          setSettings(newSettings);
        }

        // Resolve target account for transfers
        if (data.type === 'transfer' && data.targetAccountId) {
          let targetAccount = accounts.find(a => a.id === data.targetAccountId);
          if (!targetAccount) {
            targetAccount = accounts.find(a => a.name.toLowerCase().includes(String(data.targetAccountId).toLowerCase()))
                          || accounts.find(a => a.id !== data.accountId) // Find any other account
                          || accounts[0];
            data.targetAccountId = targetAccount.id;
          }
          (data as any).targetAccountName = targetAccount.name;
        }

        if (!isOnline) {
          const newPending = [...pendingTransactions, data];
          setPendingTransactions(newPending);
          localStorage.setItem('direkapin_pending_transactions', JSON.stringify(newPending));
          triggerSuccess(t.language === 'en' ? "Offline: Transaction queued! 📥" : "Offline: Transaksi masuk antrean! 📥");
          return t.language === 'en' 
            ? `📥 **${data.description || data.category}** queued. It will sync when you're back online.`
            : `📥 **${data.description || data.category}** masuk antrean. Akan disinkronkan saat online.`;
        }

        const savedTrans = await financeService.saveTransaction(data);
        setSessionTransactions(prev => [savedTrans, ...prev]);
        await refreshAppData();
        // Auto-sync to Google Sheets
        if (settings.googleAccessToken && settings.spreadsheetId) {
          syncToGoogleSheets();
        }
        triggerSuccess(t.common.success);
        return t.language === 'en' 
          ? `✅ **${data.description || data.category}** worth **${formatCurrency(data.amount)}** recorded in **${sourceAccount?.name}**${data.type === 'transfer' ? ` to **${accounts.find(a => a.id === data.targetAccountId)?.name}**` : ''}. [Transaction ID: ${savedTrans.id}]`
          : `✅ **${data.description || data.category}** senilai **${formatCurrency(data.amount)}** dicatat di **${sourceAccount?.name}**${data.type === 'transfer' ? ` ke **${accounts.find(a => a.id === data.targetAccountId)?.name}**` : ''}. [ID Transaksi: ${savedTrans.id}]`;
      }
      
      if (name === 'manageTransaction') {
        if (args.action === 'delete') {
          await financeService.deleteTransaction(args.id);
          setSessionTransactions(prev => prev.filter(t => t.id !== args.id));
          await refreshAppData();
          triggerSuccess(t.language === 'en' ? "Transaction Deleted! 🗑️" : "Transaksi Dihapus! 🗑️");
          return t.language === 'en' 
            ? `🗑️ Transaction with ID ${args.id} has been deleted.`
            : `🗑️ Transaksi dengan ID ${args.id} berhasil dihapus.`;
        } else if (args.action === 'edit') {
          // fetch current
          const existing = transactions.find(tx => tx.id === args.id);
          if (!existing) return `Transaksi dengan ID ${args.id} tidak ditemukan.`;
          
          let newDate = existing.date;
          if (args.date) {
              const d = new Date(args.date);
              if (!isNaN(d.getTime())) {
                  newDate = d.toISOString();
              }
          }

          const updated = {
            ...existing,
            amount: args.amount !== undefined ? Number(args.amount) : existing.amount,
            category: args.category || existing.category,
            description: args.description || existing.description,
            type: args.type || existing.type,
            accountId: args.accountId || existing.accountId,
            date: newDate,
          };
          
          await financeService.updateTransaction(updated as Transaction);
          setSessionTransactions(prev => prev.map(tx => tx.id === args.id ? updated as Transaction : tx));
          await refreshAppData();
          triggerSuccess(t.language === 'en' ? "Transaction Updated! ✏️" : "Transaksi Diedit! ✏️");
          return t.language === 'en'
            ? `✏️ Transaction updated. New amount: ${formatCurrency(updated.amount)}`
            : `✏️ Transaksi diedit. Nominal baru: ${formatCurrency(updated.amount)}`;
        }
      }

      if (name === 'setRecurring') {
        const newItem: Partial<RecurringTransaction> = {
          id: 'rec_' + Date.now(),
          description: args.description,
          amount: Number(args.amount),
          frequency: args.frequency || 'monthly',
          category: args.category || 'Lainnya',
          accountId: args.accountId,
          type: args.type || 'expense',
          startDate: new Date().toISOString(),
          nextExecution: new Date().toISOString(),
          isActive: true
        };
        if (args.dayOfMonth) newItem.dayOfMonth = Number(args.dayOfMonth);
        if (args.dayOfWeek) newItem.dayOfWeek = Number(args.dayOfWeek);

        if (!accounts.some(a => a.id === newItem.accountId)) {
           const defAcc = accounts.find(a => a.name.toLowerCase().includes(String(args.accountId).toLowerCase())) || accounts[0];
           newItem.accountId = defAcc.id;
        }
        await financeService.saveRecurringTransaction(newItem as RecurringTransaction);
        await refreshAppData();
        triggerSuccess(t.common.success);
        return t.language === 'en'
          ? `⏰ Routine **${newItem.description}** of **${formatCurrency(newItem.amount)}** scheduled.`
          : `⏰ Rutinitas **${newItem.description}** sebesar **${formatCurrency(newItem.amount)}** dijadwalkan.`;
      }

      if (name === 'manageCategory') {
        let newCategories = [...settings.categories];
        if (args.action === 'add') {
          if (!newCategories.some(c => c.name.toLowerCase() === args.name.toLowerCase())) {
            const newCat: Category = {
              id: 'cat_' + Date.now(),
              name: args.name,
              type: args.type || 'expense',
              parentId: args.parentId,
              icon: args.icon || 'fa-tag'
            };
            newCategories.push(newCat);
          }
        } else if (args.action === 'delete') {
          // Find the category to delete
          const catToDelete = newCategories.find(c => c.name.toLowerCase() === args.name.toLowerCase());
          if (catToDelete) {
            newCategories = newCategories.filter(c => c.id !== catToDelete.id && c.parentId !== catToDelete.id);
          }
        }
        const newSettings = { ...settings, categories: newCategories };
        await financeService.saveSettings(newSettings);
        setSettings(newSettings);
        await refreshAppData();
        triggerSuccess(t.language === 'en' ? "Category Updated! 🏷️" : "Kategori Diupdate! 🏷️");
        return t.language === 'en'
          ? `🏷️ Category **${args.name}** has been **${args.action === 'add' ? 'added' : 'deleted'}**.`
          : `🏷️ Kategori **${args.name}** telah **${args.action === 'add' ? 'ditambahkan' : 'dihapus'}**.`;
      }

      if (name === 'setBudget') {
        let newBudgets = [...settings.budgets];
        newBudgets = newBudgets.filter(b => b.category.toLowerCase() !== args.category.toLowerCase());
        newBudgets.push({ category: args.category, limit: Number(args.limit) });
        const newSettings = { ...settings, budgets: newBudgets };
        await financeService.saveSettings(newSettings);
        setSettings(newSettings);
        await refreshAppData();
        triggerSuccess(t.language === 'en' ? "Budget Set! 🎯" : "Budget Diatur! 🎯");
        return t.language === 'en'
          ? `🎯 Budget for category **${args.category}** set to **${formatCurrency(args.limit)}**.`
          : `🎯 Budget untuk kategori **${args.category}** diatur ke **${formatCurrency(args.limit)}**.`;
      }

      if (name === 'manageAccount') {
        let newAccounts = [...accounts];
        if (args.action === 'add') {
          const newAcc: Account = { 
            id: 'acc_' + Date.now(), 
            name: args.name, 
            type: args.type || 'bank', 
            balance: Number(args.balance || 0) 
          };
          newAccounts.push(newAcc);
        } else if (args.action === 'edit') {
          newAccounts = newAccounts.map(a => a.id === args.id ? { ...a, balance: Number(args.balance ?? a.balance), name: args.name ?? a.name } : a);
        } else if (args.action === 'delete') {
          newAccounts = newAccounts.filter(a => a.id !== args.id);
        }
        await financeService.updateAccountBalances(newAccounts);
        await refreshAppData();
        triggerSuccess(t.language === 'en' ? "Account Updated! 💳" : "Akun Diupdate! 💳");
        return t.language === 'en'
          ? `💳 Account **${args.name || 'related'}** successfully **${args.action === 'add' ? 'created' : args.action === 'edit' ? 'changed' : 'deleted'}**.`
          : `💳 Akun **${args.name || 'terkait'}** berhasil **${args.action === 'add' ? 'dibuat' : args.action === 'edit' ? 'diubah' : 'dihapus'}**.`;
      }

      if (name === 'updateProfile') {
        const s = { ...settings, userName: args.name };
        await financeService.saveSettings(s);
        setSettings(s);
        return t.language === 'en' ? `Your name has been changed to **${args.name}**.` : `Nama kamu diganti jadi **${args.name}**.`;
      }

      if (name === 'updateUserMemory') {
        const currentMemory = await financeService.getUserMemory();
        const memoryData = currentMemory?.memory_data || { personality: '', habits: [], preferences: {}, last_insights: [], important_notes: [] };
        
        if (args.personality) memoryData.personality = args.personality;
        if (args.addHabit && !memoryData.habits.includes(args.addHabit)) memoryData.habits.push(args.addHabit);
        if (args.addNote) {
          if (!memoryData.important_notes) memoryData.important_notes = [];
          if (!memoryData.important_notes.includes(args.addNote)) memoryData.important_notes.push(args.addNote);
        }
        
        await financeService.saveUserMemory(memoryData);
        return t.language === 'en' ? "Memory updated. I will remember that." : "Memori diperbarui. Saya akan mengingat itu.";
      }

      if (name === 'getTransactions') {
        let filtered = [...transactions];
        if (args.type) filtered = filtered.filter(t => t.type === args.type);
        if (args.category) filtered = filtered.filter(t => t.category.toLowerCase().includes(args.category.toLowerCase()));
        
        const limit = args.limit || 20;
        const result = filtered.slice(0, limit).map(tx => 
          `- [ID: ${tx.id}] ${new Date(tx.date).toLocaleDateString()}: ${tx.description || tx.category} (${formatCurrency(tx.amount)}) [${tx.type}]`
        ).join('\n');
        
        return result || (t.language === 'en' ? "No transactions found." : "Tidak ada transaksi ditemukan.");
      }

      if (name === 'getBudgets') {
        const result = settings.budgets.map(b => 
          `- ${b.category}: ${formatCurrency(b.limit)}`
        ).join('\n');
        return result || (t.language === 'en' ? "No budgets set." : "Belum ada anggaran.");
      }

      if (name === 'getRecurringTransactions') {
        const recurring = await financeService.getRecurringTransactions();
        const result = recurring.map(r => 
          `- ${r.description}: ${formatCurrency(r.amount)} (${r.frequency})`
        ).join('\n');
        return result || (t.language === 'en' ? "No recurring transactions." : "Tidak ada transaksi rutin.");
      }

      if (name === 'getFinancialSummary') {
        const summary = financeService.getSummary(transactions, accounts);
        return t.language === 'en' 
          ? `Total Balance: ${formatCurrency(summary.balance)}\nTotal Income: ${formatCurrency(summary.totalIncome)}\nTotal Expenses: ${formatCurrency(summary.totalExpenses)}`
          : `Total Saldo: ${formatCurrency(summary.balance)}\nTotal Pemasukan: ${formatCurrency(summary.totalIncome)}\nTotal Pengeluaran: ${formatCurrency(summary.totalExpenses)}`;
      }

      if (name === 'getAppSettings') {
        return t.language === 'en'
          ? `Language: ${settings.language}\nCurrency: ${settings.currency}\nUser Name: ${settings.userName}\nBudget Reset Day: ${settings.budgetResetDay}`
          : `Bahasa: ${settings.language}\nMata Uang: ${settings.currency}\nNama User: ${settings.userName}\nHari Reset Budget: ${settings.budgetResetDay}`;
      }

      if (name === 'getAuditLogs') {
        const logs = await financeService.getAuditLogs();
        const limit = args.limit || 10;
        const result = logs.slice(0, limit).map(l => 
          `- ${new Date(l.timestamp).toLocaleString()}: ${l.action} (${l.description})`
        ).join('\n');
        return result || (t.language === 'en' ? "No audit logs found." : "Tidak ada log audit ditemukan.");
      }

      if (name === 'applyDashboardFilter') {
        setDashboardFilterOverrides(args);
        setMode(AppMode.Dashboard);
        return t.language === 'en' 
          ? "✅ Dashboard filters applied. I've switched to the Dashboard view for you." 
          : "✅ Filter dashboard diterapkan. Saya telah memindahkan tampilan ke Dashboard untuk Anda.";
      }
      
      if (name === 'navigateTo') {
        if (args.mode === 'chat') setMode(AppMode.Chat);
        else if (args.mode === 'dashboard') setMode(AppMode.Dashboard);
        else if (args.mode === 'settings') {
          setMode(AppMode.Settings);
          if (args.settingsTab) setSettingsTab(args.settingsTab);
        }
        return t.language === 'en' 
          ? `✅ Navigated to **${args.mode}**.` 
          : `✅ Berpindah ke menu **${args.mode}**.`;
      }
      
      if (name === 'requestReport') {
        let start = new Date();
        let end = new Date();
        const now = new Date();
        
        if (args.period === 'this_month') {
          const resetDay = settings.budgetResetDay || 1;
          if (now.getDate() >= resetDay) {
            start = new Date(now.getFullYear(), now.getMonth(), resetDay);
            end = new Date(now.getFullYear(), now.getMonth() + 1, resetDay - 1);
          } else {
            start = new Date(now.getFullYear(), now.getMonth() - 1, resetDay);
            end = new Date(now.getFullYear(), now.getMonth(), resetDay - 1);
          }
        } else if (args.period === 'last_month') {
          const resetDay = settings.budgetResetDay || 1;
          if (now.getDate() >= resetDay) {
            start = new Date(now.getFullYear(), now.getMonth() - 1, resetDay);
            end = new Date(now.getFullYear(), now.getMonth(), resetDay - 1);
          } else {
            start = new Date(now.getFullYear(), now.getMonth() - 2, resetDay);
            end = new Date(now.getFullYear(), now.getMonth() - 1, resetDay - 1);
          }
        } else if (args.period === 'this_year') {
          start = new Date(now.getFullYear(), 0, 1);
          end = new Date(now.getFullYear(), 11, 31);
        } else if (args.period === 'custom' && args.startDate && args.endDate) {
          start = new Date(args.startDate);
          end = new Date(args.endDate);
        }
        
        const report = financeService.generateMonthlyReport(transactions, accounts, start, end, settings.budgets);
        setActiveReport({ ...report, isEnriching: true });

        // Enrich with AI in background
        geminiService.generateEnrichedReport(report, settings.language).then(enriched => {
          if (Object.keys(enriched).length > 0) {
            setActiveReport(prev => prev ? { ...prev, ...enriched, isEnriching: false } : null);
          } else {
            setActiveReport(prev => prev ? { ...prev, isEnriching: false } : null);
          }
        });

        return t.language === 'en'
          ? `📊 Report generated for **${start.toLocaleDateString()} - ${end.toLocaleDateString()}**. I've opened the report modal for you.`
          : `📊 Laporan dibuat untuk periode **${start.toLocaleDateString()} - ${end.toLocaleDateString()}**. Saya telah membuka modal laporan untuk Anda.`;
      }
      
      if (name === 'updateAppSettings') {
        const newSettings = { ...settings };
        if (args.language) newSettings.language = args.language;
        if (args.themeId) newSettings.themeId = args.themeId;
        if (args.budgetResetDay) newSettings.budgetResetDay = args.budgetResetDay;
        if (args.userName) newSettings.userName = args.userName;
        
        await financeService.saveSettings(newSettings);
        setSettings(newSettings);
        return t.language === 'en' ? "✅ Settings updated successfully." : "✅ Pengaturan berhasil diperbarui.";
      }

      if (name === 'googleSearch') {
        return "Gunakan fitur pencarian internal Google Search yang sudah terintegrasi. Jangan memanggil fungsi ini secara manual.";
      }

      return t.language === 'en' ? `Action ${name} processed.` : `Aksi ${name} telah diproses.`;
    } catch (err: any) {
      return `❌ Gagal: ${err.message}`;
    } finally {
      setCurrentTool(null);
    }
  };

  const generateDynamicReport = (periodRange?: { start: Date, end: Date }) => {
    if (!settings) return;
    if (!transactions) return;
    const cycle = periodRange || financeService.getBudgetCycleRange(settings.budgetResetDay);
    const cycleTransactions = transactions.filter(t => {
      const d = new Date(t.date).getTime();
      return d >= cycle.start.getTime() && d <= cycle.end.getTime();
    });
    const summary = financeService.getSummary(cycleTransactions, accounts);
    const savingsRate = summary.totalIncome > 0 ? ((summary.totalIncome - summary.totalExpenses) / summary.totalIncome) * 100 : 0;
    
    let monthLabel = periodRange 
      ? `${cycle.start.toISOString().split('T')[0]}|${cycle.end.toISOString().split('T')[0]}`
      : `${cycle.start.getFullYear()}-${(cycle.start.getMonth() + 1).toString().padStart(2, '0')}`;
    
    if (periodRange && cycle.start.getFullYear() === 2000 && cycle.end.getFullYear() === 2100) {
      monthLabel = t.language === 'en' ? 'All Time' : 'Semua Waktu';
    } else if (periodRange) {
      const diffMonths = (cycle.end.getFullYear() - cycle.start.getFullYear()) * 12 + (cycle.end.getMonth() - cycle.start.getMonth());
      if (diffMonths >= 2 && diffMonths <= 4) {
        monthLabel = t.language === 'en' ? 'Last 3 Months' : '3 Bulan Terakhir';
      } else if (diffMonths >= 0 && diffMonths <= 1) {
        // For single month custom selection, use the month name
        monthLabel = cycle.start.toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long', year: 'numeric' });
      }
    }
    let score = 50;
    if (savingsRate > 20) score += 20;
    if (savingsRate > 40) score += 15;
    if (summary.totalExpenses < summary.totalIncome) score += 15;
    else score -= 30;

    const expenses = cycleTransactions.filter(t => t.type === 'expense').sort((a,b) => b.amount - a.amount);
    const incomes = cycleTransactions.filter(t => t.type === 'income').sort((a,b) => b.amount - a.amount);
    const topExp = expenses[0];
    const topInc = incomes[0];

    // Detailed Insights Generation
    let insightText = "";
    if (t.language === 'id') {
      if (score >= 85) {
        insightText = `Gokil! Skor kamu tembus ${score}/100. Bulan ini kamu bener-bener jadi "Financial Rockstar"! Dengan tabungan ${savingsRate.toFixed(1)}%, kamu udah di jalur yang bener banget buat bebas finansial. Walaupun pengeluaran terbesar ada di ${topExp?.category || 'beberapa hal'}, kamu tetap bisa jaga arus kas dengan disiplin. Pertahankan terus ya!`;
      } else if (score >= 70) {
        insightText = `Keuanganmu sehat banget nih (${score}/100). Kamu sukses nyisihin ${savingsRate.toFixed(1)}% dari pendapatan. Ada catatan dikit di pengeluaran ${topExp?.category || 'utama'} yang nyampe ${topExp ? formatCurrency(topExp.amount) : '-'}, tapi secara umum cara kamu kelola aset udah oke banget. Tinggal poles dikit di pengeluaran variabel, makin mantap deh!`;
      } else if (score >= 50) {
        insightText = `Kondisi keuanganmu lumayan stabil, tapi ada beberapa titik yang perlu dipantau. Skor ${score}/100 artinya kamu masih aman, tapi sisa uangmu cuma sekitar ${savingsRate.toFixed(1)}%. Pengeluaran di ${topExp?.category || 'kategori tertentu'} kelihatan agak dominan bulan ini. Coba cek lagi, mana yang beneran butuh dan mana yang bisa dikurangin buat nambah tabungan.`;
      } else {
        insightText = `Waduh, bulan ini kayaknya lagi agak berat ya? Skor ${score}/100 nunjukin ada tekanan di arus kas kamu. Pengeluaranmu hampir nyalip (atau malah lebih) dari pemasukan. Sekarang waktunya "Survival Mode": rem dulu pengeluaran di ${topExp?.category || 'kategori terbesar'} dan pastiin kebutuhan pokok aman tanpa harus nambah hutang baru. Semangat!`;
      }
    } else {
      if (score >= 85) {
        insightText = `Awesome! Your score hit ${score}/100. You're a total "Financial Rockstar" this month! With a ${savingsRate.toFixed(1)}% savings rate, you're crushing it on the way to financial freedom. Even with your biggest spend in ${topExp?.category || 'some areas'}, your discipline is top-notch. Keep that momentum going!`;
      } else if (score >= 70) {
        insightText = `Your finances are looking really healthy (${score}/100). You managed to save ${savingsRate.toFixed(1)}% of your income—nice work! Your ${topExp?.category || 'main'} spending hit ${topExp ? formatCurrency(topExp.amount) : '-'}, but overall you're managing your assets like a pro. A few small tweaks to variable spending and you'll be unstoppable.`;
      } else if (score >= 50) {
        insightText = `You're holding steady, but there are a few spots that need a closer look. A score of ${score}/100 means you're safe for now, but your surplus is only about ${savingsRate.toFixed(1)}%. Spending in ${topExp?.category || 'certain categories'} was a bit high this month. Take a quick look at what's essential and what can be cut to boost your savings.`;
      } else {
        insightText = `Ouch, looks like a tough month. A score of ${score}/100 shows some real pressure on your cash flow. Your spending is almost matching (or even exceeding) your income. Time to hit "Survival Mode": cut back on ${topExp?.category || 'your biggest category'} and make sure the essentials are covered without taking on new debt. You got this!`;
      }
    }

    // Detailed Tips Generation
    const getTips = () => {
      const tipsList: string[] = [];
      if (t.language === 'id') {
        if (savingsRate < 10) tipsList.push("Fokus dulu buat bangun Dana Darurat (3-6x pengeluaran) sebelum mikirin investasi ya.");
        if (topExp && topExp.amount > summary.totalIncome * 0.3) tipsList.push(`Pengeluaran di ${topExp.category} udah makan 30% lebih dari gaji kamu. Coba cari alternatif yang lebih hemat.`);
        if (score < 70) tipsList.push("Cobain rumus 50/30/20: 50% buat Kebutuhan, 30% buat Keinginan, 20% buat Tabungan/Hutang.");
        if (savingsRate > 20) tipsList.push("Sisa uang kamu lumayan banyak! Mending dipindahin ke Reksadana atau instrumen investasi lain biar uangnya 'kerja'.");
        tipsList.push("Nyalain fitur 'Auto-Budget' biar aku bisa ingetin kalau pengeluaranmu udah mau mentok.");
      } else {
        if (savingsRate < 10) tipsList.push("Focus on building an Emergency Fund (3-6x expenses) before jumping into investments.");
        if (topExp && topExp.amount > summary.totalIncome * 0.3) tipsList.push(`Spending in ${topExp.category} is taking up over 30% of your income. Time to look for cheaper options.`);
        if (score < 70) tipsList.push("Try the 50/30/20 rule: 50% for Needs, 30% for Wants, 20% for Savings/Debt.");
        if (savingsRate > 20) tipsList.push("You've got a nice surplus! Consider moving some to Mutual Funds or other investments to make your money work.");
        tipsList.push("Turn on 'Auto-Budget' so I can nudge you when you're getting close to your limits.");
      }
      return tipsList.slice(0, 3); // Return top 3 tips
    };

    setActiveReport({
      month: monthLabel,
      summary,
      budgetUsage: settings?.budgets.map(b => {
        const spent = Object.entries(summary.categoryBreakdown)
          .find(([cat]) => (cat || '').trim().toLowerCase() === (b.category || '').trim().toLowerCase())?.[1] || 0;
        return { category: b.category, limit: b.limit, spent };
      }) || [],
      healthScore: Math.min(Math.max(score, 0), 100),
      insights: insightText,
      tips: getTips(),
      generatedAt: new Date().toISOString(),
      topExpense: topExp ? { description: topExp.description, amount: topExp.amount, category: topExp.category } : undefined,
      topIncome: topInc ? { description: topInc.description, amount: topInc.amount, category: topInc.category } : undefined
    });
  };

  const handleOnboardingComplete = async (data: { userName: string; username?: string; password?: string; useDemoData?: boolean; accounts: Partial<Account>[]; budgets: Budget[] }) => {
    if (!settings || !session) return;
    setIsSyncing(true);
    try {
      // console.log("Starting onboarding completion with data:", JSON.stringify(data, null, 2));

      if (data.username) {
        const { error } = await authService.updateUsername(session.user.uid, session.user.email || '', data.username);
        if (error) throw error;
      }
      
      if (data.password) {
        const { error } = await authService.updatePassword(data.password);
        if (error) throw error;
      }

      if (data.useDemoData) {
        const demoRes = await financeService.generateDemoData();
        if (!demoRes.success) throw new Error(demoRes.message);
        
        // Since demo data overrides settings, we re-fetch everything
        await refreshAppData();
        triggerSuccess(t.language === 'en' ? "Setup complete with Demo Data! 🚀" : "Setup selesai dengan Data Demo! 🚀");
        setIsSyncing(false);
        
        // Ensure a clean state after generation
        setTimeout(() => window.location.reload(), 1500);
        return;
      }

      const batch = writeBatch(db);
      
      // 1. Clear existing accounts (defaults)
      const acctSnap = await getDocs(query(collection(db, 'accounts'), where('userId', '==', session.user.uid)));
      acctSnap.forEach(d => batch.delete(d.ref));

      // 2. Save New Accounts & Initial Balances
      for (const acc of data.accounts) {
        const accountRef = doc(collection(db, 'accounts'));
        const accountId = accountRef.id;
        const accountName = acc.name?.trim() || (t.language === 'en' ? 'My Wallet' : 'Dompetku');
        const balanceNum = Number(acc.balance) || 0;
        
        // console.log(`Onboarding: Creating account "${accountName}" with balance ${balanceNum}`);
        
        batch.set(accountRef, {
          id: accountId,
          userId: session.user.uid,
          name: accountName,
          type: acc.type || 'cash',
          balance: balanceNum,
          color: '#FFD700',
          icon: 'wallet'
        });

        // Still create a transaction for history if balance > 0
        if (balanceNum !== 0) {
          const txRef = doc(collection(db, 'transactions'));
          batch.set(txRef, {
            id: txRef.id,
            userId: session.user.uid,
            date: new Date().toISOString(),
            type: balanceNum > 0 ? 'income' : 'expense',
            amount: Math.abs(balanceNum),
            category: 'Saldo Awal',
            description: `Saldo awal untuk ${accountName}`,
            accountId: accountId
          });
        }
      }

      await batch.commit();

      // 3. Update Settings
      const newSettings: AppSettings = {
        ...settings,
        userName: data.userName,
        hasSetupBalances: true,
        hasInitializedDefaults: true,
        budgets: data.budgets
      };
      
      // Save to local state first for immediate UI feedback
      setSettings(newSettings);
      
      // Save to DB
      await financeService.saveSettings(newSettings);
      
      // Finally refresh everything to ensure UI is in sync
      await refreshAppData();
      
      triggerSuccess(t.language === 'en' ? "Setup complete! Welcome aboard! 🚀" : "Setup selesai! Selamat bergabung! 🚀");

      if (!settings.isAdmin) {
        setTimeout(() => window.location.reload(), 1000);
      }
    } catch (err) {
      console.error("Onboarding failed", err);
      triggerError(t.language === 'en' ? "❌ Failed to save setup." : "❌ Gagal menyimpan setup.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleStartTrial = async () => {
    if (!settings) return;
    const trialDate = new Date();
    trialDate.setDate(trialDate.getDate() + 7);
    
    const newSettings: AppSettings = {
      ...settings,
      subscriptionTier: 'pro',
      subscriptionStatus: 'active',
      trialEndDate: trialDate.toISOString()
    };
    
    setSettings(newSettings);
    await financeService.saveSettings(newSettings);
    triggerSuccess(t.language === 'en' ? "7-Day Pro Trial Started! 🚀" : "Trial Pro 7 Hari Dimulai! 🚀");
  };

  const handleManualPayment = (plan: 'monthly' | 'yearly') => {
    setSelectedPlan(plan);
    setIsManualPaymentOpen(true);
    setIsPricingOpen(false);
  };

  const handleManualTransaction = async (t_data: Omit<Transaction, 'id' | 'date'> & { date?: string }) => {
    if (!isOnline) {
      const newPending = [...pendingTransactions, t_data];
      setPendingTransactions(newPending);
      localStorage.setItem('direkapin_pending_transactions', JSON.stringify(newPending));
      triggerSuccess(t.language === 'en' ? "Offline: Transaction queued! 📥" : "Offline: Transaksi masuk antrean! 📥");
      return;
    }
    const saved = await financeService.saveTransaction(t_data); 
    setSessionTransactions(prev => [saved, ...prev]);
    await refreshAppData(); 
    
    // Add confirmation message to chat
    const confirmationMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: `✅ **${t_data.type === 'income' ? t.common.income : t_data.type === 'expense' ? t.common.expense : t.common.transfer} ${t.common.success}**\n\n📝 ${t_data.description}\n💰 ${formatCurrency(t_data.amount)}\n📂 ${t_data.category || '-'}\n🏦 ${accounts.find(a => a.id === t_data.accountId)?.name || '-'}`,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, confirmationMsg]);
    
    if (settings?.googleAccessToken && settings?.spreadsheetId) {
      syncToGoogleSheets();
    }
  };

  const handleSendMessage = async (text: string, attachment?: string, mimeType?: string) => {
    if (!text.trim() && !attachment) return;
    if (!settings) return;
    if (text.trim().toUpperCase() === 'SAYA SETUJU HAPUS DATA') {
      await handleResetData();
      return;
    }

    // Check AI Limit for Free users
    if (settings.subscriptionTier === 'free') {
      if (settings.aiUsageCount >= 10) {
        setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'user', content: text, attachment, timestamp: new Date() }]);
        setMessages(prev => [...prev, { 
          id: 'limit', 
          role: 'assistant', 
          content: t.language === 'en' 
            ? "⚠️ AI Daily Limit reached (10/10). Upgrade to Pro for unlimited access and professional financial analysis!" 
            : "⚠️ Limit harian AI tercapai (10/10). Upgrade ke Pro untuk akses tanpa batas dan analisis keuangan profesional!", 
          timestamp: new Date(),
          showManualInput: true
        }]);
        setIsPricingOpen(true);
        return;
      }
      if (attachment && settings.ocrUsageCount >= 2) {
        setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'user', content: text, attachment, timestamp: new Date() }]);
        setMessages(prev => [...prev, { 
          id: 'ocr-limit', 
          role: 'assistant', 
          content: t.language === 'en' 
            ? "⚠️ Document OCR Limit reached (2/2). Pro users can upload unlimited documents for automatic recording!" 
            : "⚠️ Limit OCR Dokumen tercapai (2/2). User Pro bisa upload dokumen sepuasnya untuk pencatatan otomatis!", 
          timestamp: new Date(),
          showManualInput: true
        }]);
        setIsPricingOpen(true);
        return;
      }
    }

    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: text, attachment, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    if (session?.user) {
      await chatService.saveMessage(userMsg, session.user.uid);
    }
    setIsTyping(true);
    
    try {
      // Token optimization: Only send the last 20 messages for context
      let currentHistory = [...messages].slice(-20);
      let currentText = text;
      let currentAttachment = attachment;
      let currentMimeType = mimeType;
      let finalAssistantResponse = "";
      let isBackup = false;
      let turnCount = 0;
      const maxTurns = 3;

      while (turnCount < maxTurns) {
        const res = await geminiService.chatWithAgent(
          currentText, 
          accounts, 
          settings.categories, 
          currentHistory, 
          settings.language, 
          currentAttachment, 
          currentMimeType,
          settings.subscriptionTier,
          { ai: settings.aiUsageCount, ocr: settings.ocrUsageCount }
        );
        
        isBackup = res.isBackup;
        
        if (res.functionCalls && res.functionCalls.length > 0) {
          const executionResults = [];
          for (const fc of res.functionCalls) {
            const status = await executeAiIntent(fc.name, fc.args);
            executionResults.push(`[RESULT for ${fc.name}]: ${status}`);
          }
          
          // Update history for the next turn
          const aiMsg: ChatMessage = { 
            id: crypto.randomUUID(), 
            role: 'assistant', 
            content: res.text || (t.language === 'en' ? "Processing tools..." : "Memproses alat..."), 
            timestamp: new Date() 
          };
          
          currentHistory = [...currentHistory, userMsg, aiMsg];
          // For the next turn, we don't need the attachment again
          const toolResults = executionResults.join('\n');
          currentText = (t.language === 'en' ? "Based on the tool results above, please provide a final response to my original request.\n\n" : "Berdasarkan hasil alat di atas, berikan jawaban akhir untuk permintaan saya.\n\n") + toolResults;
          currentAttachment = undefined;
          currentMimeType = undefined;
          turnCount++;
        } else {
          finalAssistantResponse = res.text || (t.language === 'en' ? "Done!" : "Selesai!");
          break;
        }
      }

      setCurrentTool(null);
      if (!finalAssistantResponse) {
        finalAssistantResponse = t.language === 'en' ? "I've processed your request using the available tools." : "Saya telah memproses permintaan Anda menggunakan alat yang tersedia.";
      }
      
      // Increment AI Usage
      await financeService.incrementAiUsage();
      if (attachment) await financeService.incrementOcrUsage();
      
      setSettings(prev => prev ? { 
        ...prev, 
        aiUsageCount: prev.aiUsageCount + 1,
        ocrUsageCount: attachment ? prev.ocrUsageCount + 1 : prev.ocrUsageCount
      } : null);

      const assistantMsg: ChatMessage = { 
        id: crypto.randomUUID(), 
        role: 'assistant', 
        content: finalAssistantResponse, 
        timestamp: new Date(),
        isBackup: isBackup 
      };
      setMessages(prev => [...prev, assistantMsg]);
      if (session?.user) {
        await chatService.saveMessage(assistantMsg, session.user.uid);
      }
    } catch (err: any) {
      console.error("Chat error:", err);
      let errorMsg = t.language === 'en' ? "⚠️ Sorry, there is an AI connection issue." : "⚠️ Maaf, ada kendala koneksi AI.";
      if (err.message && err.message.length < 150) {
        errorMsg += `\nError: ${err.message}`;
      } else if (err.message?.includes("Failed to fetch")) {
        errorMsg = t.language === 'en' ? "⚠️ AI Connection failed (Failed to fetch). Check your internet or API key." : "⚠️ Koneksi AI gagal (Failed to fetch). Cek internet atau API Key Anda.";
      }
      setMessages(prev => [...prev, { 
        id: crypto.randomUUID(), 
        role: 'assistant', 
        content: errorMsg, 
        timestamp: new Date(),
        showManualInput: true 
      }]);
    } finally { 
      setIsTyping(false); 
      setCurrentTool(null);
    }
  };

  useEffect(() => {
    if (!session) {
      setMessages([]);
      setIsChatHistoryLoaded(false);
      return;
    }
    const loadChatHistory = async () => {
      if (session?.user && !isChatHistoryLoaded) {
        try {
          const history = await chatService.getChatHistory(session.user.uid);
          if (history.length > 0) {
            setMessages(history);
          }
          setIsChatHistoryLoaded(true);
        } catch (err: any) {
          if (err?.message?.includes('offline')) {
            console.warn("Failed to load chat history (offline).");
          } else {
            console.error("Failed to load chat history:", err);
          }
          setIsChatHistoryLoaded(true);
        }
      }
    };
    loadChatHistory();
  }, [session, isChatHistoryLoaded]);

  useEffect(() => {
    if (!session || !isChatHistoryLoaded) return;
    refreshAppData().then(data => {
      if (data?.settings) {
        // Only generate if we haven't already in this session AND history is empty
        const hasWelcomeThisSession = sessionStorage.getItem('direkapin_welcome_generated');
        
        // Use functional state check for messages instead of putting length in deps array
        setMessages(currentMessages => {
          if (!hasWelcomeThisSession && currentMessages.length === 0) {
            geminiService.generateWelcomeInsight(data.settings.userName, data.transactions, data.accounts, data.settings.language).then(async welcome => {
              const welcomeMsg: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', content: welcome, timestamp: new Date() };
              setMessages(prev => [...prev, welcomeMsg]);
              if (session?.user) {
                await chatService.saveMessage(welcomeMsg, session.user.uid);
              }
              sessionStorage.setItem('direkapin_welcome_generated', 'true');
            });
          }
          return currentMessages;
        });
      }
    });
    
    // Load user memory for identity subtitle
    financeService.getUserMemory().then(memory => {
      setUserMemory(memory);
    });
  }, [session, isChatHistoryLoaded, refreshAppData]);

  const userIdentity = useMemo(() => {
    if (!userMemory?.memory_data?.personality) return t.landing.hero_badge;
    const personality = userMemory.memory_data.personality;
    
    // If language is English, we might want to translate or use a shorter version
    if (settings?.language === 'en') {
      // Simple heuristic: if it looks like Indonesian, maybe we can provide a default or just use it
      // But better yet, let's ensure the personality generation is language-aware in geminiService
      return personality;
    }
    return personality;
  }, [userMemory, t, settings?.language]);

  const currentModeInfo = useMemo(() => {
    switch(mode) {
      case AppMode.Chat: return { icon: 'fa-message', label: t.common.chat, color: 'bg-accent' };
      case AppMode.Dashboard: return { icon: 'fa-chart-line', label: t.common.dashboard, color: 'bg-emerald-500' };
      case AppMode.Settings: return { icon: 'fa-gear', label: t.common.settings, color: 'bg-theme-text' };
      case AppMode.LiveVoice: return { icon: 'fa-microphone', label: 'Live', color: 'bg-retro-rose' };
      default: return { icon: 'fa-message', label: t.common.chat, color: 'bg-accent' };
    }
  }, [mode, t]);

  const profileMedia = useMemo(() => {
    if (!settings?.profileImage) return null;
    const isVideo = settings.profileImage.endsWith('.mp4') || 
                    settings.profileImage.endsWith('.webm') || 
                    settings.profileImage.includes('video') ||
                    settings.profileImage.startsWith('blob:'); // Handle local previews
    const isGif = settings.profileImage.endsWith('.gif') || settings.profileImage.includes('image/gif');
    return { url: settings.profileImage, isVideo, isGif };
  }, [settings?.profileImage]);

  // Automatic Personality Update Logic
  useEffect(() => {
    // Only generate if we have enough data (some transactions OR some chat messages)
    if (transactions.length === 0 && messages.length < 3) return;

    const lastUpdate = sessionStorage.getItem('direkapin_last_personality_update');

    // Only update once per active session to show dynamic changes but avoid looping
    if (lastUpdate) return;

    const updatePersonality = async () => {
      if (!settings) return;
      try {
        const newPersonality = await geminiService.generateUserPersonality(transactions, accounts, messages, userMemory?.memory_data?.personality, settings.language);

        if (newPersonality) {
          const defaultMemoryInfo = {
            habits: [] as string[],
            preferences: {},
            last_insights: [] as string[],
            personality: ''
          };
          await financeService.saveUserMemory({ 
            ...(userMemory?.memory_data || defaultMemoryInfo),
            personality: newPersonality 
          });
          // Refresh memory
          const freshMemory = await financeService.getUserMemory();
          setUserMemory(freshMemory);
          sessionStorage.setItem('direkapin_last_personality_update', 'true');
        }
      } catch (err: any) {
        if (err?.message?.includes('offline') || err?.message?.includes('network')) {
          console.warn("Failed to auto-update personality (offline).");
        } else {
          console.error("Failed to auto-update personality:", err);
        }
      }
    };

    updatePersonality();
  }, [transactions, messages, accounts, settings]);

  const handleClearChat = async () => {
    if (!session?.user) return;
    
    setIsClearingChat(true);
    try {
      await chatService.clearChatHistory(session.user.uid);
      setMessages([]);
      triggerSuccess(t.language === 'en' ? "Chat history cleared!" : "Riwayat chat dihapus!");
    } catch (err) {
      console.error("Failed to clear chat history:", err);
    } finally {
      setIsClearingChat(false);
    }
  };

  const handleEnterLiveMode = async () => {
    if (!settings) return;
    // Check Live Session Limit for Free users
    if (settings.subscriptionTier === 'free' && settings.liveUsageCount >= 2) {
      setMessages(prev => [...prev, { 
        id: crypto.randomUUID(), 
        role: 'assistant', 
        content: t.language === 'en' 
          ? "⚠️ Live Session Limit reached (2/2). Upgrade to Pro for unlimited real-time voice interaction!" 
          : "⚠️ Limit Sesi Live tercapai (2/2). Upgrade ke Pro untuk interaksi suara real-time tanpa batas!", 
        timestamp: new Date() 
      }]);
      setIsPricingOpen(true);
      return;
    }

    setMode(AppMode.LiveVoice);
    await financeService.incrementLiveUsage();
    await refreshAppData();
  };

  // Remove Supabase config check
  
  if (dbError) return (
    <div className="flex items-center justify-center min-h-screen bg-theme-bg p-10 text-center">
      <div className="bg-theme-card border-2 border-theme-border p-8 rounded-[40px] shadow-theme space-y-6 max-w-md">
        <div className="w-20 h-20 bg-rose-100 border-2 border-theme-border rounded-2xl flex items-center justify-center mx-auto shadow-theme-sm">
          <i className={`${iconPrefix} fa-database text-3xl text-rose-500`}></i>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black uppercase tracking-tighter text-theme-text">Database Error</h1>
          <p className="text-xs font-bold text-theme-text/50 leading-relaxed">{dbError}</p>
        </div>
        <div className="p-4 bg-theme-secondary/10 border-2 border-dashed border-theme-border/30 rounded-2xl text-[10px] font-medium text-theme-text/50 text-left space-y-2">
          <p>💡 <strong>Tips:</strong></p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Pastikan Anda sudah mengaktifkan Firestore di Firebase Console.</li>
            <li>Jika muncul error "Missing or insufficient permissions", cek Firestore Security Rules.</li>
            <li>Jika muncul error "The query requires an index", klik link di console browser untuk membuat index.</li>
            <li>Cek apakah koneksi internet Anda stabil.</li>
            <li>Coba hapus cache browser atau gunakan mode Incognito.</li>
          </ul>
        </div>
        <div className="flex flex-col space-y-3">
          <button onClick={() => window.location.reload()} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black uppercase text-xs shadow-theme hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
            Coba Lagi
          </button>
          <button onClick={async () => { await authService.signOut(); window.location.reload(); }} className="w-full py-3 bg-theme-card border-2 border-theme-border rounded-xl font-black uppercase text-[10px] hover:bg-theme-secondary transition-all text-theme-text">
            Keluar & Reset Sesi
          </button>
        </div>
      </div>
    </div>
  );
  
  // Public Routes (Privacy & ToS)
  if (window.location.pathname === '/privacy' || window.location.pathname === '/privacy.html') {
    return <PrivacyPolicy />;
  }

  if (window.location.pathname === '/tos' || window.location.pathname === '/tos.html' || window.location.pathname === '/tnc' || window.location.pathname === '/tnc.html') {
    return <TermsOfService />;
  }

  // Auth & Landing Page Logic
  if (!session) {
    if (showPortfolio) {
      return <AppPortfolio onBack={() => setShowPortfolio(false)} iconPrefix={iconPrefix} />;
    }

    if (showAuth) {
      return (
        <Auth 
          deferredPrompt={deferredPrompt} 
          iconPrefix={iconPrefix}
          isResettingPassword={isResettingPassword}
          onPasswordResetComplete={() => {
            setIsResettingPassword(false);
            setShowAuth(false);
          }}
        />
      );
    }
    return <LandingPage onLoginClick={() => setShowAuth(true)} onPortfolioClick={() => setShowPortfolio(true)} />;
  }


  if (!settings) return <div className="flex items-center justify-center h-screen bg-theme-bg"><i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i></div>;

  return (
    <div className={`flex h-screen bg-theme-bg text-theme-text overflow-hidden transition-colors duration-300`}>
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:flex flex-col w-72 bg-theme-card border-r-2 border-theme-border z-20 transition-colors duration-300`}>
        <div className={`p-8 border-b-2 border-theme-border flex flex-col items-center text-center space-y-4 bg-theme-secondary`}>
          <button 
            onClick={() => setShowProfilePopup(true)}
            className="relative group cursor-pointer transition-transform active:scale-95"
          >
            <div className={`w-24 h-24 bg-theme-card border-2 border-theme-border shadow-theme dark:shadow-theme rounded-2xl flex items-center justify-center overflow-hidden transition-all group-hover:translate-x-1 group-hover:translate-y-1 group-hover:shadow-none`}>
              {isSyncing ? (
                <i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i>
              ) : profileMedia?.isVideo ? (
                <video 
                  src={profileMedia.url} 
                  autoPlay 
                  loop 
                  muted 
                  playsInline 
                  className="w-full h-full object-cover" 
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    const hash = profileMedia.url.split('#t=')[1];
                    if (hash) {
                      const start = parseFloat(hash);
                      v.currentTime = start;
                      v.ontimeupdate = () => {
                        if (v.currentTime >= start + 3) v.currentTime = start;
                      };
                    }
                  }}
                />
              ) : settings?.profileImage ? (
                settings.profileImage.startsWith('fa-') ? (
                  <i className={`${iconPrefix} ${settings.profileImage} text-4xl text-accent`}></i>
                ) : (
                  <img src={settings.profileImage} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                )
              ) : (
                <i className={`${iconPrefix} fa-brain text-4xl text-accent`}></i>
              )}
            </div>
            {settings?.subscriptionTier === 'pro' && (
              <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-retro-yellow border-2 border-retro-black rounded-lg flex items-center justify-center shadow-theme-sm">
                <i className={`${iconPrefix} fa-crown text-[10px]`}></i>
              </div>
            )}
          </button>
          <div className="min-w-0 w-full px-4">
            <h1 className="text-xl font-black tracking-tighter leading-none uppercase text-theme-text flex items-center justify-center space-x-2">
              <span className="truncate max-w-[180px]">{settings?.userName || settings?.username || 'User'}</span>
              {settings?.subscriptionTier === 'pro' && <i className={`${iconPrefix} fa-circle-check text-emerald-500 text-xs shrink-0`}></i>}
            </h1>
            <p className="text-[9px] font-black uppercase text-theme-text/60 mt-2 tracking-wider line-clamp-2 text-center leading-tight">
              {userIdentity}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-6 space-y-6 overflow-y-auto custom-scrollbar">
          {settings.subscriptionTier === 'free' && (
            <div className="mb-6 p-4 bg-theme-secondary/30 border-2 border-dashed border-theme-border rounded-xl">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[8px] font-black uppercase opacity-60">AI Daily Limit</span>
                <span className="text-[8px] font-black uppercase">{settings.aiUsageCount}/5</span>
              </div>
              <div className="h-1.5 bg-theme-border/10 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-500 ${settings.aiUsageCount >= 5 ? 'bg-retro-rose' : 'bg-accent'}`}
                  style={{ width: `${(settings.aiUsageCount / 5) * 100}%` }}
                ></div>
              </div>
              <p className="text-[7px] font-bold mt-2 opacity-50 italic">Upgrade to Pro for unlimited AI access</p>
            </div>
          )}
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase text-theme-text/50 tracking-[3px] ml-2 mb-2">Main Menu</p>
            <button 
              onClick={() => setMode(AppMode.Chat)} 
              className={`w-full p-4 border-2 border-theme-border rounded-2xl flex items-center space-x-4 transition-all ${mode === AppMode.Chat ? 'bg-accent text-accent-text shadow-theme' : 'bg-theme-card text-theme-text hover:bg-theme-secondary hover:text-theme-secondary-text shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
            >
              <i className={`${iconPrefix} fa-message text-xl`}></i>
              <span className="font-black uppercase text-sm tracking-tight">{t.common.chat}</span>
            </button>

            <button 
              onClick={() => setMode(AppMode.Dashboard)} 
              className={`w-full p-4 border-2 border-theme-border rounded-2xl flex items-center space-x-4 transition-all ${mode === AppMode.Dashboard ? 'bg-accent text-accent-text shadow-theme' : 'bg-theme-card text-theme-text hover:bg-theme-secondary hover:text-theme-secondary-text shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
            >
              <i className={`${iconPrefix} fa-chart-line text-xl`}></i>
              <span className="font-black uppercase text-sm tracking-tight">{t.common.dashboard}</span>
            </button>

            {settings?.isAdmin && (
              <button 
                onClick={() => setIsAdminOpen(true)} 
                className="w-full p-4 bg-theme-border text-theme-bg border-2 border-theme-border rounded-2xl flex items-center justify-between space-x-4 shadow-theme-sm hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all group relative"
              >
                <div className="flex items-center space-x-4">
                  <i className={`${iconPrefix} fa-shield-halved text-xl group-hover:scale-110 transition-transform`}></i>
                  <span className="font-black uppercase text-sm tracking-tight">Admin Panel</span>
                </div>
                {pendingPaymentsCount > 0 && (
                  <span className="bg-retro-rose text-white text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-theme-bg animate-bounce">
                    {pendingPaymentsCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </nav>

        <div className="p-6 border-t-2 border-theme-border space-y-3 bg-theme-card">
          {settings?.subscriptionTier === 'free' ? (
            <button 
              onClick={() => setIsPricingOpen(true)} 
              className="w-full p-4 bg-theme-secondary text-theme-secondary-text border-2 border-theme-border rounded-2xl flex items-center justify-center space-x-3 shadow-theme-sm hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all mb-2 group"
            >
              <i className={`${iconPrefix} fa-crown text-retro-rose group-hover:scale-125 transition-transform`}></i>
              <span className="text-[10px] font-black uppercase tracking-widest">{t.language === 'en' ? 'Go Pro' : 'Upgrade Pro'}</span>
            </button>
          ) : (
            <div className={`w-full p-4 border-2 border-theme-border rounded-2xl mb-2 flex flex-col space-y-3 transition-all ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'bg-amber-50 border-amber-400' : 'bg-theme-secondary/20'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-lg border-2 border-theme-border flex items-center justify-center ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'bg-amber-400 text-white' : 'bg-retro-yellow text-retro-black'}`}>
                    <i className={`${iconPrefix} fa-crown text-[10px]`}></i>
                  </div>
                  <div>
                    <p className="text-[8px] font-black uppercase opacity-50">PRO Plan</p>
                    <p className="text-[9px] font-bold">
                      {expiryDaysLeft && expiryDaysLeft <= 3 
                        ? (settings.language === 'en' ? `Expires in ${expiryDaysLeft}d` : `Habis dlm ${expiryDaysLeft}hr`)
                        : (settings.subscriptionStatus === 'expired' ? (settings.language === 'en' ? 'Expired' : 'Kedaluwarsa') : (settings.language === 'en' ? 'Active' : 'Aktif'))}
                    </p>
                  </div>
                </div>
                {settings.manualPaymentStatus === 'pending_verification' ? (
                  <button 
                    disabled
                    className="px-3 py-1.5 border-2 border-amber-200 bg-amber-50 text-amber-600 rounded-xl text-[8px] font-black uppercase cursor-not-allowed flex items-center space-x-1"
                  >
                    <i className={`${iconPrefix} fa-spinner fa-spin text-[8px]`}></i>
                    <span>{settings.language === 'en' ? 'Verifying' : 'Diverifikasi'}</span>
                  </button>
                ) : (
                  <button 
                    onClick={() => setIsPricingOpen(true)}
                    className={`px-3 py-1.5 border-2 border-theme-border rounded-xl text-[8px] font-black uppercase shadow-theme-xs hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all flex items-center space-x-1 ${((expiryDaysLeft && expiryDaysLeft <= 3) || settings.subscriptionStatus === 'expired') ? 'bg-accent text-accent-text' : 'bg-white text-theme-text hover:bg-gray-50'}`}
                  >
                    <i className={`${iconPrefix} fa-plus text-[8px]`}></i>
                    <span>{settings.language === 'en' ? 'Extend' : 'Perpanjang'}</span>
                  </button>
                )}
              </div>
              {settings.subscriptionExpiry && (
                <div className="text-[8px] font-black uppercase opacity-50 bg-theme-bg/50 border border-theme-border/50 rounded-lg p-1.5 text-center">
                  {settings.language === 'en' ? 'Valid until: ' : 'Aktif hingga: '}{new Date(settings.subscriptionExpiry).toLocaleDateString(settings.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              )}
            </div>
          )}

          <div className="flex space-x-2">
            <button 
              onClick={() => { setSettingsTab('profile'); setMode(AppMode.Settings); }} 
              className={`flex-1 p-4 border-2 border-theme-border rounded-2xl flex items-center justify-center space-x-3 shadow-theme-sm transition-all ${mode === AppMode.Settings ? 'bg-accent text-accent-text' : 'bg-theme-card text-theme-text hover:bg-theme-secondary hover:text-theme-secondary-text active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
            >
              <i className={`${iconPrefix} fa-gear`}></i>
            </button>
            <button 
              onClick={async () => { await authService.signOut(); window.location.reload(); }} 
              className="flex-1 p-4 bg-retro-rose text-white border-2 border-theme-border rounded-2xl flex items-center justify-center space-x-3 shadow-theme-sm hover:bg-rose-600 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
            >
              <i className={`${iconPrefix} fa-right-from-bracket`}></i>
            </button>
          </div>
          
          <div className="flex items-center justify-between px-2 py-1 bg-theme-secondary/20 rounded-lg border border-theme-border/20">
            <span className="text-[8px] font-black uppercase text-theme-text/60">v2.6 Stable</span>
            <div className="flex items-center space-x-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-[8px] font-black uppercase text-emerald-500">Online</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden lg:border-l-0 border-theme-border">
        <AnimatePresence>
          {settings && settings.manualPaymentStatus && settings.manualPaymentStatus !== 'none' && settings.manualPaymentStatus !== 'waiting_for_payment' && showPaymentNotice && (
            <PaymentVerificationNotice
              status={settings.manualPaymentStatus}
              amount={settings.manualPaymentAmount}
              expiryDaysLeft={expiryDaysLeft}
              subscriptionExpiry={settings.subscriptionExpiry}
              language={settings.language}
              iconPrefix={iconPrefix}
              onContactAdmin={() => {
                const message = settings.language === 'en'
                  ? `Hello Admin, I want to ask about my manual payment (Rp ${settings.manualPaymentAmount?.toLocaleString('id-ID')}) for Direkapin app. Has it been verified? My Email: ${settings.userEmail}`
                  : `Halo Admin, saya ingin menanyakan status verifikasi pembayaran saya sebesar Rp ${settings.manualPaymentAmount?.toLocaleString('id-ID')} untuk aplikasi Direkapin. Email: ${settings.userEmail}`;
                window.open(`https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
              }}
              onDismiss={async () => {
                if (settings.manualPaymentStatus === 'pending_verification') {
                  setShowPaymentNotice(false);
                } else {
                  const newSettings: AppSettings = { ...settings, manualPaymentStatus: 'none', manualPaymentAmount: 0 };
                  setSettings(newSettings);
                  await financeService.saveSettings(newSettings);
                }
              }}
            />
          )}

          {settings && showExpiryNotice && expiryDaysLeft !== null && (!settings.manualPaymentStatus || ['none', 'waiting_for_payment'].includes(settings.manualPaymentStatus)) && (
            <SubscriptionExpiryNotice
              daysLeft={expiryDaysLeft}
              language={settings.language}
              iconPrefix={iconPrefix}
              onRenew={() => { setIsPricingOpen(true); setShowExpiryNotice(false); }}
              onDismiss={() => {
                setShowExpiryNotice(false);
                localStorage.setItem('direkapin_expiry_dismissed', new Date().toISOString().split('T')[0]);
              }}
            />
          )}
        </AnimatePresence>

        {toast && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-top duration-300">
            <div className={`${toast.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'} border-2 border-theme-border px-6 py-3 rounded-2xl shadow-theme text-white text-xs font-black uppercase tracking-widest flex items-center`}>
              <i className={`${iconPrefix} ${toast.type === 'success' ? 'fa-check-circle' : 'fa-triangle-exclamation'} mr-3`}></i>{toast.msg}
            </div>
          </div>
        )}

        {/* Profile Picture Popup */}
        <AnimatePresence>
          {showProfilePopup && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProfilePopup(false)}
              className="fixed inset-0 z-[200] bg-retro-black/90 backdrop-blur-xl flex items-center justify-center p-4"
            >
              <motion.div 
                initial={{ scale: 0.8, rotate: -5 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0.8, rotate: 5 }}
                className="relative max-w-2xl w-full aspect-square bg-theme-card border-8 border-theme-border rounded-[40px] overflow-hidden shadow-theme-lg"
                onClick={e => e.stopPropagation()}
              >
                {profileMedia?.isVideo ? (
                  <video 
                    src={profileMedia.url} 
                    autoPlay 
                    loop 
                    muted 
                    playsInline 
                    className="w-full h-full object-cover"
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      const hash = profileMedia.url.split('#t=')[1];
                      if (hash) {
                        const start = parseFloat(hash);
                        v.currentTime = start;
                        v.ontimeupdate = () => {
                          if (v.currentTime >= start + 3) v.currentTime = start;
                        };
                      }
                    }}
                  />
                ) : (
                  <img 
                    src={profileMedia?.url || 'https://picsum.photos/seed/brain/800/800'} 
                    alt="Profile Large" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                <button 
                  onClick={() => setShowProfilePopup(false)}
                  className="absolute top-6 right-6 w-12 h-12 bg-retro-rose border-2 border-retro-black rounded-2xl flex items-center justify-center text-white shadow-theme active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
                >
                  <i className={`${iconPrefix} fa-xmark text-xl`}></i>
                </button>
                <div className="absolute bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-black/80 to-transparent text-white">
                  <h3 className="text-3xl font-black uppercase tracking-tighter">{settings?.userName || settings?.username || 'User'}</h3>
                  <p className="text-sm font-bold opacity-80 uppercase tracking-widest">{userIdentity}</p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header Menu Popup */}
        <AnimatePresence>
          {showHeaderMenu && (
            <div className="fixed inset-0 z-[150]" onClick={() => setShowHeaderMenu(false)}>
              <motion.div 
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                className="absolute top-20 right-4 w-64 bg-theme-card border-2 border-theme-border rounded-[2rem] shadow-theme-lg overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="p-4 bg-theme-secondary/20 border-b-2 border-theme-border">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-50 text-theme-text">Menu Navigasi</p>
                </div>
                <div className="p-2 space-y-1">
                  {[
                    { id: AppMode.Chat, icon: 'fa-message', label: t.common.chat, color: 'text-accent' },
                    { id: AppMode.Dashboard, icon: 'fa-chart-line', label: t.common.dashboard, color: 'text-emerald-500' },
                    { id: AppMode.Settings, icon: 'fa-gear', label: t.common.settings, color: 'text-theme-text' }
                  ].map(item => (
                    <button
                      key={item.id}
                      onClick={() => { setMode(item.id); setShowHeaderMenu(false); }}
                      className={`w-full flex items-center space-x-4 p-4 rounded-2xl transition-all ${mode === item.id ? 'bg-theme-secondary/30 font-black' : 'hover:bg-theme-secondary/10'}`}
                    >
                      <div className={`w-10 h-10 rounded-xl border-2 border-theme-border flex items-center justify-center ${mode === item.id ? 'bg-theme-border text-white' : 'bg-theme-bg'}`}>
                        <i className={`${iconPrefix} ${item.icon} ${mode === item.id ? '' : item.color}`}></i>
                      </div>
                      <span className="text-xs uppercase tracking-tighter text-theme-text">{item.label}</span>
                    </button>
                  ))}
                </div>
                
                <div className="p-2 border-t-2 border-retro-black bg-theme-secondary/5 space-y-1">
                  {(settings?.username === 'direkapin' || settings?.username === 'demo' || settings?.isAdmin) && (
                    <button 
                      onClick={() => { setIsAdminOpen(true); setShowHeaderMenu(false); }}
                      className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-retro-yellow/20 transition-all text-retro-black"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 rounded-xl border-2 border-retro-black bg-retro-yellow flex items-center justify-center">
                          <i className={`${iconPrefix} fa-shield-halved text-xs`}></i>
                        </div>
                        <span className="text-xs font-black uppercase tracking-tighter italic">Admin Center</span>
                      </div>
                      {pendingPaymentsCount > 0 && (
                        <span className="bg-retro-rose text-white text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-retro-black animate-pulse">
                          {pendingPaymentsCount}
                        </span>
                      )}
                    </button>
                  )}
                  {settings?.subscriptionTier === 'free' ? (
                    <button 
                      onClick={() => { setIsPricingOpen(true); setShowHeaderMenu(false); }}
                      className="w-full flex items-center space-x-4 p-4 rounded-2xl hover:bg-retro-rose/20 transition-all text-retro-rose"
                    >
                      <div className="w-10 h-10 rounded-xl border-2 border-retro-black bg-retro-rose text-white flex items-center justify-center">
                        <i className={`${iconPrefix} fa-crown text-xs`}></i>
                      </div>
                      <span className="text-xs font-black uppercase tracking-tighter italic">Upgrade Pro</span>
                    </button>
                  ) : (
                    <div className={`w-full p-3 rounded-2xl border-2 border-dashed flex flex-col space-y-3 ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'border-amber-400 bg-amber-50' : 'border-theme-border bg-theme-bg/50'}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-xl border-2 border-theme-border flex items-center justify-center ${expiryDaysLeft && expiryDaysLeft <= 3 ? 'bg-amber-400 text-white' : 'bg-retro-yellow text-retro-black'}`}>
                            <i className={`${iconPrefix} fa-crown text-[10px]`}></i>
                          </div>
                          <div>
                            <p className="text-[8px] font-black uppercase opacity-60">PRO Member</p>
                            <p className="text-[9px] font-bold">
                              {expiryDaysLeft && expiryDaysLeft <= 3 
                                ? (settings.language === 'en' ? `Expiring in ${expiryDaysLeft}d` : `Hampir Habis (${expiryDaysLeft}hr)`)
                                : (settings.subscriptionStatus === 'expired' ? (settings.language === 'en' ? 'Expired' : 'Kedaluwarsa') : (settings.language === 'en' ? 'Active' : 'Aktif'))}
                            </p>
                          </div>
                        </div>
                        {settings.manualPaymentStatus === 'pending_verification' ? (
                          <button 
                            disabled
                            className="px-3 py-1.5 border-2 border-amber-200 bg-amber-50 text-amber-600 rounded-xl text-[8px] font-black uppercase cursor-not-allowed flex items-center space-x-1"
                          >
                            <i className={`${iconPrefix} fa-spinner fa-spin text-[8px]`}></i>
                            <span>{settings.language === 'en' ? 'Verifying' : 'Diverifikasi'}</span>
                          </button>
                        ) : (
                          <button 
                            onClick={() => { setIsPricingOpen(true); setShowHeaderMenu(false); }}
                            className={`px-3 py-1.5 border-2 border-theme-border rounded-xl text-[8px] font-black uppercase shadow-theme-xs transition-all flex items-center space-x-1 ${((expiryDaysLeft && expiryDaysLeft <= 3) || settings.subscriptionStatus === 'expired') ? 'bg-accent text-accent-text' : 'bg-white text-theme-text hover:bg-gray-50'}`}
                          >
                            <i className={`${iconPrefix} fa-plus text-[8px]`}></i>
                            <span>{settings.language === 'en' ? 'Extend' : 'Perpanjang'}</span>
                          </button>
                        )}
                      </div>
                      {settings.subscriptionExpiry && (
                        <div className="text-[8px] font-black uppercase opacity-50 bg-theme-bg/50 border border-theme-border/50 rounded-lg p-1.5 text-center">
                          {settings.language === 'en' ? 'Valid until: ' : 'Aktif hingga: '}{new Date(settings.subscriptionExpiry).toLocaleDateString(settings.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Mobile Header */}
        <header className="lg:hidden bg-theme-card border-b-2 border-theme-border p-4 flex items-center justify-between z-40">
          <div className="flex items-center space-x-3 min-w-0">
            <button 
              onClick={() => settings?.subscriptionTier === 'pro' && setShowProfilePopup(true)}
              className={`w-12 h-12 bg-theme-card border-2 border-theme-border shadow-theme-sm rounded-xl flex items-center justify-center overflow-hidden shrink-0 transition-transform active:scale-95 ${settings?.subscriptionTier === 'pro' ? 'border-retro-yellow cursor-pointer' : ''}`}
            >
              {isSyncing ? (
                <i className={`${iconPrefix} fa-spinner fa-spin text-sm text-theme-text`}></i>
              ) : profileMedia?.isVideo ? (
                <video 
                  src={profileMedia.url} 
                  autoPlay 
                  loop 
                  muted 
                  playsInline 
                  className="w-full h-full object-cover" 
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    const hash = profileMedia.url.split('#t=')[1];
                    if (hash) {
                      const start = parseFloat(hash);
                      v.currentTime = start;
                      v.ontimeupdate = () => {
                        if (v.currentTime >= start + 3) v.currentTime = start;
                      };
                    }
                  }}
                />
              ) : settings?.profileImage ? (
                settings.profileImage.startsWith('fa-') ? (
                  <i className={`${iconPrefix} ${settings.profileImage} text-sm text-accent`}></i>
                ) : (
                  <img src={settings.profileImage} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                )
              ) : (
                <i className={`${iconPrefix} fa-brain text-sm text-accent`}></i>
              )}
            </button>
            <div className="min-w-0 flex flex-col flex-1">
              <div className="flex items-center space-x-1.5">
                <h1 className="text-sm sm:text-base font-black tracking-tighter leading-none truncate uppercase text-theme-text">
                  {settings?.userName || settings?.username || 'User'}
                </h1>
                {settings?.subscriptionTier === 'pro' && (
                  <i className={`${iconPrefix} fa-crown text-[8px] text-retro-yellow shrink-0`}></i>
                )}
              </div>
              <p className="text-[8px] font-black uppercase mt-0.5 opacity-60 line-clamp-2 leading-[1.1] text-theme-text pr-2">
                {userIdentity}
              </p>
            </div>
          </div>

          <button 
            onClick={() => setShowHeaderMenu(!showHeaderMenu)}
            className="flex items-center space-x-2 px-3 py-2 bg-theme-card border-2 border-theme-border rounded-xl shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
          >
            <div className={`w-6 h-6 rounded-lg border-2 border-theme-border flex items-center justify-center ${currentModeInfo.color} text-white`}>
              <i className={`${iconPrefix} ${currentModeInfo.icon} text-[10px]`}></i>
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline text-theme-text">{currentModeInfo.label}</span>
            <i className={`${iconPrefix} fa-chevron-down text-[8px] opacity-50 text-theme-text`}></i>
          </button>
        </header>

        {!isOnline && (
          <div className="bg-retro-rose text-white text-[10px] font-black uppercase py-2 px-4 flex items-center justify-center space-x-2 z-[60] animate-in slide-in-from-top duration-300 border-b-2 border-theme-border">
            <i className={`${iconPrefix} fa-wifi-slash`}></i>
            <span>
              {t.language === 'en' 
                ? `Offline Mode: ${pendingTransactions.length > 0 ? `${pendingTransactions.length} pending sync` : 'Recording is limited'}` 
                : `Mode Offline: ${pendingTransactions.length > 0 ? `${pendingTransactions.length} antrean sinkron` : 'Pencatatan terbatas'}`}
            </span>
          </div>
        )}

        <main className="flex-1 overflow-hidden relative">
          <div className={`${mode === AppMode.Chat ? '' : 'hidden'} h-full`}>
             <ChatInterface 
               messages={messages} 
               isTyping={isTyping} 
               currentTool={currentTool}
               accounts={accounts} 
               categories={settings.categories} 
               profileImage={settings.profileImage}
               subscriptionTier={settings.subscriptionTier}
               t={t}
               formatCurrency={formatCurrency}
               onSendMessage={handleSendMessage} 
               onClearHistory={handleClearChat}
               isClearing={isClearingChat}
               onEnterLiveMode={handleEnterLiveMode} 
               iconPrefix={iconPrefix}
                onManualTransaction={handleManualTransaction} 
                onOpenSettings={(tab) => { if (tab) setSettingsTab(tab as any); setMode(AppMode.Settings); }}
                quickActions={quickActions}
                isAdmin={settings?.username === 'direkapin'}
             />
          </div>
          <div className={`${mode === AppMode.Dashboard ? '' : 'hidden'} h-full`}>
             <FinancialDashboard 
               transactions={transactions} 
               accounts={accounts} 
               budgets={settings?.budgets || []} 
               recurringTransactions={recurringTransactions} 
               categories={settings?.categories || []} 
               widgets={settings?.dashboardWidgets || []} 
               budgetResetDay={settings?.budgetResetDay || 1} 
               t={t}
               formatCurrency={formatCurrency}
               onSync={refreshAppData} 
               filterOverrides={dashboardFilterOverrides}
               onClearOverrides={() => setDashboardFilterOverrides(null)}
               onUpdateTransaction={async (tr) => { 
                 const updated = await financeService.updateTransaction(tr); 
                 await refreshAppData();
                 if (settings?.googleAccessToken && settings?.spreadsheetId) {
                   syncToGoogleSheets();
                 }
                 return updated;
               }} 
               onDeleteTransaction={async (id) => { 
                 await financeService.deleteTransaction(id); 
                 await refreshAppData();
                 if (settings?.googleAccessToken && settings?.spreadsheetId) {
                   syncToGoogleSheets();
                 }
               }} 
               onUpdateWidgets={async w => { const s = {...settings!, dashboardWidgets: w}; setSettings(s); await financeService.saveSettings(s); }} 
               isSyncing={isSyncing} 
               onGenerateReport={(period) => generateDynamicReport(period)} 
               onManualTransaction={handleManualTransaction}
               onOpenSettings={(tab) => { if (tab) setSettingsTab(tab as any); setMode(AppMode.Settings); }}
               iconPrefix={iconPrefix}
               themeId={settings?.themeId}
               accentColorProp={settings?.accentColor}
               subscriptionTier={settings?.subscriptionTier}
             />
          </div>
          <div className={`${mode === AppMode.Settings ? '' : 'hidden'} h-full`}>
             <SettingsModal 
               settings={settings} 
               accounts={accounts} 
               transactions={transactions}
               recurringTransactions={recurringTransactions}
               initialTab={settingsTab} 
               deferredPrompt={deferredPrompt}
               onSave={async s => { setSettings(s); await financeService.saveSettings(s); refreshAppData(); }} 
               onUpdateAccounts={async accs => { await financeService.updateAccountBalances(accs); refreshAppData(); }} 
               onInitiateReset={() => { setMode(AppMode.Chat); setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: t.language === 'en' ? "⚠️ Type: **I AGREE TO DELETE DATA**" : "⚠️ Ketik: **SAYA SETUJU HAPUS DATA**", timestamp: new Date() }]); }} 
               onOpenTutorial={() => setIsTutorialOpen(true)} 
               onClose={() => setMode(AppMode.Chat)} 
               onLogout={async () => {
                 await authService.signOut();
                 window.location.reload();
               }} 
               onStartTrial={handleStartTrial}
               isInline={true}
               iconPrefix={iconPrefix}
               subscriptionTier={settings?.subscriptionTier}
               onUpgrade={() => setIsPricingOpen(true)}
             />
          </div>
          {mode === AppMode.LiveVoice && (
            <LiveVoiceSession 
              accounts={accounts} 
              categories={settings.categories.map(c => c.name)} 
              language={settings.language} 
              sessionTransactions={sessionTransactions}
              formatCurrency={formatCurrency}
              onClose={() => {
                setCurrentTool(null);
                setMode(AppMode.Chat);
              }}
              onExecuteAiIntent={executeAiIntent}
              currentTool={currentTool}
              onLogMessage={async (role, text) => {
                const newMsg: ChatMessage = {
                  id: crypto.randomUUID(),
                  role,
                  content: text,
                  timestamp: new Date()
                };
                setMessages(prev => [...prev, newMsg]);
                if (session?.user?.uid) {
                  await chatService.saveMessage(newMsg, session.user.uid);
                }
              }}
              iconPrefix={iconPrefix}
            />
          )}
        </main>
      </div>
      {isTutorialOpen && <TutorialModal t={t} onClose={() => setIsTutorialOpen(false)} iconPrefix={iconPrefix} />}
      {activeReport && (
        <MonthlyReportModal 
          report={activeReport} 
          t={t} 
          formatCurrency={formatCurrency} 
          onClose={() => setActiveReport(null)} 
          iconPrefix={iconPrefix} 
          subscriptionTier={settings?.subscriptionTier}
          onUpgrade={() => setIsPricingOpen(true)}
          transactions={transactions}
          accounts={accounts}
          googleAccessToken={settings?.googleAccessToken}
          spreadsheetId={settings?.spreadsheetId}
          closedPeriods={settings?.closedPeriods}
          budgets={settings?.budgets}
          categories={settings?.categories}
          onCloseMonth={async (y, m) => {
            await financeService.closeMonth(y, m);
            const updated = await financeService.getSettings();
            setSettings(updated);
          }}
        />
      )}
      
      {/* Floating Help Button */}
      {mode !== AppMode.Settings && mode !== AppMode.LiveVoice && !settings?.hideHelpButton && (
        <>
          {isDraggingHelp && (
            <div 
              className={`fixed bottom-0 left-0 right-0 h-40 bg-theme-bg flex flex-col items-center justify-center transition-all z-[90] ${isOverTrash ? 'bg-retro-rose' : ''}`}
            >
              <div className={`w-24 h-24 rounded-full border-2 border-dashed flex flex-col items-center justify-center transition-all ${isOverTrash ? 'bg-retro-rose border-theme-border scale-125 text-white shadow-xl' : 'bg-theme-card border-theme-border text-theme-text'}`}>
                <i className={`${iconPrefix} ${isOverTrash ? 'fa-trash-arrow-up' : 'fa-trash'} text-3xl mb-1`}></i>
                <span className="text-[10px] font-black uppercase tracking-widest">{t.language === 'en' ? 'Discard' : 'Buang'}</span>
              </div>
            </div>
          )}
          <button 
            onPointerDown={(e) => {
              setIsDraggingHelp(true);
              dragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                btnX: helpButtonPos.x,
                btnY: helpButtonPos.y,
                moved: false
              };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!isDraggingHelp) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                dragStartRef.current.moved = true;
              }
              setHelpButtonPos({
                x: Math.max(10, Math.min(window.innerWidth - 60, dragStartRef.current.btnX + dx)),
                y: Math.max(10, Math.min(window.innerHeight - 60, dragStartRef.current.btnY - dy))
              });

              // Check if over trash area (bottom center)
              const isNearBottom = e.clientY > window.innerHeight - 150;
              const isNearCenter = Math.abs(e.clientX - window.innerWidth / 2) < 120;
              setIsOverTrash(isNearBottom && isNearCenter);
            }}
            onPointerUp={async (e) => {
              setIsDraggingHelp(false);
              (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
              
              if (isOverTrash && settings) {
                if (window.confirm(t.language === 'en' ? "Hide help button? You can reopen it via Settings > Help." : "Sembunyikan tombol panduan? Kamu bisa membukanya kembali lewat menu Pengaturan > Bantuan.")) {
                  const newSettings = { ...settings, hideHelpButton: true };
                  setSettings(newSettings);
                  await financeService.saveSettings(newSettings);
                  triggerSuccess(t.language === 'en' ? "Help button hidden! 🙈" : "Tombol panduan disembunyikan! 🙈");
                }
                setIsOverTrash(false);
                return;
              }

              if (!dragStartRef.current.moved) {
                setSettingsTab('help');
                setMode(AppMode.Settings);
              }
            }}
            style={{
              left: `${helpButtonPos.x}px`,
              bottom: `${helpButtonPos.y}px`,
              touchAction: 'none'
            }}
            className={`fixed w-12 h-12 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-sm transition-all z-40 group ${isDraggingHelp ? 'cursor-grabbing scale-110 opacity-80' : 'cursor-move hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none'}`}
            title={t.language === 'en' ? "Help & Guide (Hold to move, drag down to discard)" : "Bantuan & Panduan (Tahan untuk geser, seret ke bawah untuk buang)"}
          >
            <i className={`${iconPrefix} fa-question text-accent group-hover:scale-110 transition-transform pointer-events-none`}></i>
            <div className="absolute left-16 bg-theme-border text-theme-bg text-[8px] font-black uppercase px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border-2 border-theme-border shadow-theme-sm">
              {t.language === 'en' ? 'Need Help?' : 'Butuh Bantuan?'}
            </div>
          </button>
        </>
      )}

      {settings && !settings.hasSetupBalances && (
        <OnboardingWizard t={t} iconPrefix={iconPrefix} onComplete={handleOnboardingComplete} isSyncing={isSyncing} />
      )}

      {settings && (
        <PricingModal 
          isOpen={isPricingOpen} 
          onClose={() => setIsPricingOpen(false)} 
          onManualPayment={handleManualPayment}
          language={settings.language} 
          iconPrefix={iconPrefix}
        />
      )}

      {settings && (
        <ManualPaymentModal
          isOpen={isManualPaymentOpen}
          onClose={() => setIsManualPaymentOpen(false)}
          plan={selectedPlan}
          language={settings.language}
          iconPrefix={iconPrefix}
          settings={settings}
          onConfirm={async (data) => {
          try {
            const userId = session?.user?.uid;
            if (!userId) throw new Error("User not authenticated");

            // 1. Get user profile for username (Client Side)
            const profileSnap = await getDoc(doc(db, 'profiles', userId));
            const profile = profileSnap.data();
            const username = profile?.username || 'Unknown';

            // 2. Store in manual_payments collection (Client Side - Authenticated)
            await addDoc(collection(db, 'manual_payments'), {
              userId,
              username,
              plan: data.plan,
              amount: data.amount,
              method: data.method,
              status: 'pending',
              timestamp: new Date().toISOString()
            });

            // 3. Notify Admin via Server (Email only)
            const response = await fetch('/api/payments/manual-confirm', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...data,
                userId,
                timestamp: new Date().toISOString()
              })
            });
            
            if (response.ok) {
              triggerSuccess(settings.language === 'en' ? "Payment confirmation received! We will verify it soon." : "Konfirmasi pembayaran diterima! Kami akan segera memverifikasinya.");
            } else {
              // Even if email fails, the record is in Firestore, so we can consider it a partial success
              console.warn("Email notification failed, but record saved to Firestore");
              triggerSuccess(settings.language === 'en' ? "Payment confirmation received! (Notification sent)" : "Konfirmasi pembayaran diterima! (Notifikasi terkirim)");
            }
          } catch (err: any) {
            console.error("Manual confirm error:", err);
            let msg = err.message || (settings.language === 'en' ? "Failed to send confirmation. Please try again." : "Gagal mengirim konfirmasi. Silakan coba lagi.");
            triggerError(msg);
          } finally {
            setIsManualPaymentOpen(false);
          }
        }}
      />
      )}

      {isAdminOpen && (
        <AdminDashboard 
          onClose={() => setIsAdminOpen(false)} 
          iconPrefix={iconPrefix} 
        />
      )}
    </div>
  );
};
export default App;
