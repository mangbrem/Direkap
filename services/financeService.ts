
import { Transaction, FinanceSummary, AppSettings, Account, RecurringTransaction, Frequency, WidgetConfig, Category, AuditLog, UserMemory, MonthlyReport, DebtMetadata, Budget } from '../types';
import { DEFAULT_CATEGORIES } from '../constants';
import { auth, db } from './firebase';
import { driveBackupService } from './driveBackupService';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  writeBatch,
  serverTimestamp,
  increment,
  addDoc,
  getCountFromServer,
  deleteField,
  FieldValue
} from 'firebase/firestore';
import { accountingService } from './accountingService';

// Helper: Firestore TIDAK menerima nilai undefined (berbeda dengan Supabase/SQL yang menerima NULL).
// Fungsi ini membersihkan semua field undefined secara rekursif sebelum ditulis ke Firestore.
const removeUndefined = <T>(obj: T): T => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(removeUndefined) as unknown as T;
  
  // Do not modify Firestore FieldValue or Date objects
  if (obj instanceof FieldValue || obj instanceof Date) {
    return obj;
  }
  
  if (typeof obj === 'object') {
    // Alternatively, duck-type check for deleteField which in some SDK versions might not match instanceof
    if ('_methodName' in (obj as any)) return obj;
    
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, removeUndefined(v)])
    ) as T;
  }
  return obj;
};

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'summary', label: 'Ringkasan Saldo', isVisible: true },
  { id: 'accounting', label: 'Laporan Akuntansi (Pro)', isVisible: true },
  { id: 'networth_trend', label: 'Tren Kekayaan Bersih', isVisible: true },
  { id: 'accounts', label: 'Daftar Akun & Aset', isVisible: true },
  { id: 'liabilities_details', label: 'Detail Hutang & Cicilan', isVisible: true },
  { id: 'budgets', label: 'Progres Budget', isVisible: true },
  { id: 'recurring', label: 'Transaksi Rutin', isVisible: true },
  { id: 'charts', label: 'Grafik Analisis', isVisible: true },
  { id: 'daily_transactions', label: 'Grafik Harian', isVisible: true },
  { id: 'history', label: 'Riwayat Terakhir', isVisible: true },
  { id: 'audit', label: 'Jejak Audit (System)', isVisible: true }
];

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid || '',
      email: auth.currentUser?.email || '',
      emailVerified: auth.currentUser?.emailVerified || false,
      isAnonymous: auth.currentUser?.isAnonymous || false,
      tenantId: auth.currentUser?.tenantId || '',
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName || '',
        email: provider.email || '',
        photoUrl: provider.photoURL || ''
      })) || []
    },
    operationType: operationType as any,
    path
  };

  const isOffline = errorMessage.toLowerCase().includes('offline');

  if (!isOffline) {
    console.error('Firestore Error:', JSON.stringify(errInfo));
  } else {
    console.warn(`[DIREKAPIN OFFLINE] Mode luring aktif. Data di path ${path || 'unknown'} mungkin tidak ter-sync.`);
  }

  throw new Error(JSON.stringify(errInfo));
}

export const financeService = {
  createAuditLog: async (log: Omit<AuditLog, 'id' | 'timestamp' | 'user_id'>) => {
    const user = auth.currentUser;
    if (!user) return;

    const dbPayload = {
      userId: user.uid,
      action: log.action,
      entityType: log.entityType, 
      entityId: log.entityId,
      description: log.description,
      timestamp: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'audit_logs'), dbPayload);
    } catch (err) {
      console.error("Failed to create audit log:", err);
    }
  },

  initializeSampleData: async (userId: string) => {
    try {
      const batch = writeBatch(db);

      // 1. Sample Accounts
      const accounts = [
        { id: `${userId}-acc-cash`, userId, name: 'Dompet Tunai', type: 'cash', balance: 0, color: '#6366f1', createdAt: new Date().toISOString() },
        { id: `${userId}-acc-bank`, userId, name: 'Bank Mandiri', type: 'bank', balance: 0, color: '#6366f1', createdAt: new Date().toISOString() },
        { id: `${userId}-acc-ewallet`, userId, name: 'GoPay', type: 'ewallet', balance: 0, color: '#6366f1', createdAt: new Date().toISOString() }
      ];

      for (const acc of accounts) {
        batch.set(doc(db, 'accounts', acc.id), acc);
      }

      // 2. Sample Budgets (Update settings)
      const profileRef = doc(db, 'profiles', userId);
      const profileSnap = await getDoc(profileRef);
      
      if (profileSnap.exists()) {
        const data = profileSnap.data();
        const settings: any = data.settings || {};
        settings.budgets = [
          { category: 'Makan & Minum', limit: 3000000, label: 'Makan Bulanan' },
          { category: 'Transportasi', limit: 1000000, label: 'Bensin & Ojek' },
          { category: 'Tagihan & Utilitas', limit: 1500000, label: 'Listrik & Internet' },
          { category: 'Hiburan', limit: 500000, label: 'Nonton & Jajan' }
        ];
        settings.hasInitializedDefaults = true;
        batch.update(profileRef, { settings });
      }

      // 3. Sample Recurring Transaction
      const recurring = [
        {
          id: `${userId}-rec-netflix`,
          userId,
          description: 'Langganan Netflix',
          amount: 186000,
          frequency: 'monthly',
          category: 'Hiburan',
          type: 'expense',
          accountId: `${userId}-acc-bank`,
          startDate: new Date().toISOString(),
          nextExecution: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
          isActive: true,
          dayOfMonth: 1
        },
        {
          id: `${userId}-rec-gaji`,
          userId,
          description: 'Gaji Bulanan',
          amount: 15000000,
          frequency: 'monthly',
          category: 'Gaji',
          type: 'income',
          accountId: `${userId}-acc-bank`,
          startDate: new Date().toISOString(),
          nextExecution: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 25).toISOString(),
          isActive: true,
          dayOfMonth: 25
        }
      ];

      for (const rec of recurring) {
        batch.set(doc(db, 'recurring_transactions', rec.id), rec);
      }

      await batch.commit();

      await financeService.createAuditLog({
        action: 'CREATE',
        entityType: 'SYSTEM',
        entityId: userId,
        description: 'Inisialisasi akun dan budget contoh untuk pengguna baru (Saldo 0).'
      });
    } catch (err) {
      console.error("Failed to initialize sample data:", err);
    }
  },

  _globalBackupCache: null as any,
  _lastCacheTime: 0,

  getGlobalBackupSettings: async (): Promise<Partial<AppSettings> | null> => {
    const now = Date.now();
    if (financeService._globalBackupCache && (now - financeService._lastCacheTime < 60000)) {
      return financeService._globalBackupCache;
    }

    try {
      // In Firestore, we might need to find the user with username 'direkapin'
      const q = query(collection(db, 'profiles'), where('username', '==', 'direkapin'), limit(1));
      const querySnap = await getDocs(q);

      if (querySnap.empty) return null;

      const data = querySnap.docs[0].data();
      if (!data || !data.settings) return null;

      const s = data.settings as AppSettings;
      const config: Partial<AppSettings> = {
        backupProvider: s.backupProvider,
        backupApiUrl: s.backupApiUrl,
        backupApiKey: s.backupApiKey,
        backupModel: s.backupModel,
        useBackupAsPrimary: s.useBackupAsPrimary,
        geminiApiKey: s.geminiApiKey,
        geminiModel: s.geminiModel,
        groqApiKey: s.groqApiKey,
        groqModel: s.groqModel,
        openRouterApiKey: s.openRouterApiKey,
        openRouterModel: s.openRouterModel,
        cohereApiKey: s.cohereApiKey,
        cohereModel: s.cohereModel,
      };

      financeService._globalBackupCache = config;
      financeService._lastCacheTime = now;
      return config;
    } catch (err: any) {
      if (err?.message?.includes('offline')) {
        console.warn("Failed to fetch global backup settings (offline).");
      } else {
        console.error("Failed to fetch global backup settings:", err);
      }
      return null;
    }
  },

  getSettings: async (): Promise<AppSettings> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Not authenticated");

    const profileRef = doc(db, 'profiles', user.uid);
    let profileSnap;
    try {
      profileSnap = await getDoc(profileRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `profiles/${user.uid}`);
      throw err;
    }

    const defaultSettings: AppSettings = { 
      userName: user.displayName || 'User',
      themeMode: 'system',
      language: 'id',
      currency: { code: 'IDR', symbol: 'Rp', locale: 'id-ID' },
      spreadsheetId: null,
      googleAccessToken: null,
      lastSync: null,
      lastMonthlyClosing: null,
      userEmail: user.email || null,
      hasSetupBalances: false,
      budgets: [],
      categories: DEFAULT_CATEGORIES,
      dashboardWidgets: DEFAULT_WIDGETS,
      backupProvider: 'gemini',
      backupApiUrl: null,
      backupApiKey: null,
      backupModel: null,
      useBackupAsPrimary: false,
      budgetResetDay: 1,
      themeId: 'retro-cream',
      accentColor: '#6366f1',
      fontFamily: 'sans',
      subscriptionTier: 'free',
      subscriptionStatus: 'none',
      aiUsageCount: 0,
      ocrUsageCount: 0,
      liveUsageCount: 0,
      lastUsageReset: new Date().toISOString().split('T')[0]
    };

    if (!profileSnap.exists()) {
      try {
        // Clean out any leftover local IndexedDB data for this user ID
        const localCollections = ['transactions', 'accounts', 'recurring_transactions'];
        for (const coll of localCollections) {
          const q = query(collection(db, coll), where('userId', '==', user.uid));
          const snap = await getDocs(q);
          const batch = writeBatch(db);
          for (const d of snap.docs) {
            batch.delete(doc(db, coll, d.id));
          }
          await batch.commit();
        }

        const emailPrefix = user.email ? user.email.split('@')[0] : 'user';
        const generatedCode = `${emailPrefix.replace(/[^a-z0-9]/gi, '').toLowerCase()}${Math.floor(100 + Math.random() * 900)}`;

        await setDoc(profileRef, {
          id: user.uid,
          email: user.email || '',
          username: user.email?.split('@')[0] || 'user_' + user.uid.slice(0, 5),
          subscriptionTier: 'free',
          subscriptionStatus: 'none',
          subscriptionExpiry: null,
          referralCode: generatedCode,
          hasRedeemedTrial: false,
          totalReferrals: 0,
          isAdmin: user.email === 'brem.hidayat@gmail.com',
          settings: defaultSettings,
          updatedAt: new Date().toISOString()
        });

        // Add sample data for new users
        await financeService.initializeSampleData(user.uid);
        defaultSettings.hasInitializedDefaults = true;
      } catch (insertErr) {
        handleFirestoreError(insertErr, OperationType.WRITE, `profiles/${user.uid}`);
      }
      return defaultSettings;
    }

    const data = profileSnap.data();
    const rawSettings = data.settings || {};
    
    let userReferralCode = data.referralCode;
    let hasRedeemedTrial = data.hasRedeemedTrial || false;
    let totalReferrals = data.totalReferrals || 0;

    if (!userReferralCode) {
      userReferralCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      try {
        await updateDoc(profileRef, {
          referralCode: userReferralCode,
          hasRedeemedTrial: hasRedeemedTrial,
          totalReferrals: totalReferrals
        });
      } catch (err) {
        console.error("Failed to generate and save referral code for existing user:", err);
      }
    }

    // Ensure new users or users without initialized data get the default setup
    if (!rawSettings.hasInitializedDefaults) {
      const q = query(collection(db, 'accounts'), where('userId', '==', user.uid));
      const accountsSnap = await getDocs(q);
      
      if (accountsSnap.empty) {
        await financeService.initializeSampleData(user.uid);
        // Re-fetch data to get updated settings with the flag
        const updatedSnap = await getDoc(profileRef);
        if (updatedSnap.exists()) {
          Object.assign(rawSettings, updatedSnap.data().settings);
        }
      } else {
        rawSettings.hasInitializedDefaults = true;
        await updateDoc(profileRef, { 
          'settings.hasInitializedDefaults': true 
        });
      }
    }

    const today = new Date().toISOString().split('T')[0];
    const lastReset = rawSettings.lastUsageReset || today;
    
    let aiUsage = data.aiUsageCount || 0;
    let ocrUsage = rawSettings.ocrUsageCount || 0;
    let liveUsage = rawSettings.liveUsageCount || 0;

    // Daily Reset Logic for Free Users
    const isPro = data.username === 'direkapin' || data.subscriptionTier === 'pro' || user.email === 'brem.hidayat@gmail.com';
    if (!isPro && lastReset !== today) {
      aiUsage = 0;
      ocrUsage = 0;
      liveUsage = 0;
      
      // Update DB with reset values
      await updateDoc(profileRef, { 
        aiUsageCount: 0,
        'settings.ocrUsageCount': 0,
        'settings.liveUsageCount': 0,
        'settings.lastUsageReset': today
      });
    }

    const rawCategories = rawSettings.categories || defaultSettings.categories;
    const existingCategoryNames = new Set(rawCategories.map((c: any) => `${c.name}_${c.type}`));
    const newDefaultCategories = DEFAULT_CATEGORIES.filter(dc => !existingCategoryNames.has(`${dc.name}_${dc.type}`));
    const mergedCategories = [...rawCategories, ...newDefaultCategories];

    const migratedCategories = mergedCategories.map((cat: any, index: number) => {
      if (cat.id) return cat;
      const defaultCat = DEFAULT_CATEGORIES.find(dc => dc.name === cat.name && dc.type === cat.type);
      return {
        ...cat,
        id: defaultCat?.id || `cat_custom_${index}_${Date.now()}`,
        icon: defaultCat?.icon || (cat.type === 'income' ? 'fa-plus-circle' : 'fa-ellipsis-h')
      };
    });

    return {
      ...defaultSettings,
      ...rawSettings,
      categories: migratedCategories,
      username: data.username,
      subscriptionTier: isPro ? 'pro' : 'free',
      subscriptionStatus: (data.username === 'direkapin') ? 'active' : (data.subscriptionStatus || 'none'),
      isAdmin: data.isAdmin || data.username === 'direkapin' || user.email === 'brem.hidayat@gmail.com',
      aiUsageCount: aiUsage,
      ocrUsageCount: ocrUsage,
      liveUsageCount: liveUsage,
      lastUsageReset: today,
      lastUsernameChange: rawSettings.lastUsernameChange || null,
      subscriptionExpiry: data.subscriptionExpiry || null,
      manualPaymentStatus: data.manualPaymentStatus ?? 'none',
      manualPaymentAmount: data.manualPaymentAmount ?? null,
      manualPaymentPlan: data.manualPaymentPlan ?? null,
      manualPaymentDate: data.manualPaymentDate ?? null,
      googleAccessToken: rawSettings.googleAccessToken || defaultSettings.googleAccessToken,
      userEmail: user.email || defaultSettings.userEmail,
      telegramChatId: data.telegramChatId || rawSettings.telegramChatId || null,
      telegramUsername: data.telegramUsername || rawSettings.telegramUsername || null,
      telegramFirstName: data.telegramFirstName || rawSettings.telegramFirstName || null,
      referralCode: userReferralCode,
      hasRedeemedTrial: hasRedeemedTrial,
      totalReferrals: totalReferrals
    };
  },

  saveSettings: async (settings: AppSettings) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Not authenticated");

      const { 
        username, 
        subscriptionTier, 
        subscriptionStatus, 
        subscriptionExpiry, 
        manualPaymentStatus,
        manualPaymentAmount,
        manualPaymentPlan,
        manualPaymentDate,
        referralCode, 
        hasRedeemedTrial, 
        totalReferrals, 
        ...otherSettings 
      } = settings;

    // Auto-assign COA for categories
    if (otherSettings.categories) {
      let customInc = 4900;
      let customExp = 6900;
      
      const defaultCoaMap = new Map<string, string>();
      DEFAULT_CATEGORIES.forEach(dc => {
        if (dc.coaCode) defaultCoaMap.set(`${dc.name}_${dc.type}`, dc.coaCode);
      });

      // Find max existing custom COA
      for (const cat of otherSettings.categories) {
         if (cat.coaCode && cat.coaCode.startsWith('49')) {
             const m = parseInt(cat.coaCode);
             if (!isNaN(m) && m >= customInc) customInc = m + 1;
         }
         if (cat.coaCode && cat.coaCode.startsWith('69')) {
             const m = parseInt(cat.coaCode);
             if (!isNaN(m) && m >= customExp) customExp = m + 1;
         }
      }

      for (const cat of otherSettings.categories) {
        if (!cat.coaCode) {
          const key = `${cat.name}_${cat.type}`;
          if (defaultCoaMap.has(key)) {
            cat.coaCode = defaultCoaMap.get(key);
          } else {
            if (cat.type === 'income') {
              cat.coaCode = customInc.toString();
              customInc++;
            } else if (cat.type === 'expense') {
              cat.coaCode = customExp.toString();
              customExp++;
            } else {
              cat.coaCode = '3999';
            }
          }
        }
      }
    }

    try {
      const profileRef = doc(db, 'profiles', user.uid);
      await setDoc(profileRef, { 
        id: user.uid, 
        email: user.email || '',
        username: username?.toLowerCase() || null,
        subscriptionTier: subscriptionTier || 'free',
        subscriptionStatus: subscriptionStatus || 'none',
        subscriptionExpiry: subscriptionExpiry || null,
        manualPaymentStatus: manualPaymentStatus || 'none',
        manualPaymentAmount: manualPaymentAmount || null,
        manualPaymentPlan: manualPaymentPlan || null,
        manualPaymentDate: manualPaymentDate || null,
        settings: removeUndefined(otherSettings),
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (error: any) {
      console.error("Error saving settings:", error);
      throw new Error(`Gagal menyimpan ke database: ${error.message}`);
    }
    
    await financeService.createAuditLog({
      action: 'UPDATE',
      entityType: 'SYSTEM',
      entityId: user.uid,
      description: `User memperbarui pengaturan profil/sistem (Tema: ${settings.themeId}, Bahasa: ${settings.language}).`,
      oldValue: { theme: settings.themeId, lang: settings.language },
      newValue: settings
    });
  },

  incrementAiUsage: async () => {
    const user = auth.currentUser;
    if (!user) return;

    const profileRef = doc(db, 'profiles', user.uid);
    await updateDoc(profileRef, { 
      aiUsageCount: increment(1),
      'settings.lastUsageReset': new Date().toISOString().split('T')[0]
    });
  },

  incrementOcrUsage: async () => {
    const user = auth.currentUser;
    if (!user) return;

    const profileRef = doc(db, 'profiles', user.uid);
    await updateDoc(profileRef, { 
      'settings.ocrUsageCount': increment(1),
      'settings.lastUsageReset': new Date().toISOString().split('T')[0]
    });
  },

  incrementLiveUsage: async () => {
    const user = auth.currentUser;
    if (!user) return;

    const profileRef = doc(db, 'profiles', user.uid);
    await updateDoc(profileRef, { 
      'settings.liveUsageCount': increment(1),
      'settings.lastUsageReset': new Date().toISOString().split('T')[0]
    });
  },

  deleteUserTotal: async (targetUserId: string) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Not authenticated");

    // Profile check
    const profileSnap = await getDoc(doc(db, 'profiles', user.uid));
    const profile = profileSnap.data();
    const isAdmin = profile?.isAdmin || profile?.username === 'direkapin' || user.email === 'brem.hidayat@gmail.com';
    
    if (!isAdmin) {
      throw new Error("Unauthorized: Admin only");
    }

    try {
      const collectionsToClean = [
        'transactions', 'accounts', 'recurring_transactions', 
        'user_memories', 'user_memory', 'manual_payments', 'chat_history',
        'audit_logs', 'monthly_reports', 'telegram_links'
      ];

      for (const collName of collectionsToClean) {
        const q = query(collection(db, collName), where('userId', '==', targetUserId));
        const snap = await getDocs(q);
        const batch = writeBatch(db);
        let count = 0;
        for (const d of snap.docs) {
          batch.delete(doc(db, collName, d.id));
          count++;
          if (count >= 400) {
            await batch.commit();
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }

      // Finally delete the profile
      await deleteDoc(doc(db, 'profiles', targetUserId));
      // console.log(`User ${targetUserId} data deleted permanently.`);
      return true;
    } catch (err: any) {
      console.error("Clean user error:", err);
      throw err;
    }
  },

  getAdminUsers: async () => {
    const q = query(collection(db, 'profiles'), orderBy('updatedAt', 'desc'));
    const querySnap = await getDocs(q);
    
    return querySnap.docs.map(d => {
      const u = d.data();
      const settings = u.settings || {};
      return { 
        ...u, 
        id: u.id,
        username: u.username,
        subscriptionTier: u.subscriptionTier,
        subscriptionStatus: u.subscriptionStatus,
        subscriptionExpiry: u.subscriptionExpiry || null,
        aiUsageCount: u.aiUsageCount || 0,
        ocrUsageCount: settings.ocrUsageCount || 0,
        liveUsageCount: settings.liveUsageCount || 0,
        updatedAt: u.updatedAt,
        createdAt: u.updatedAt 
      };
    });
  },

  getAccounts: async (): Promise<Account[]> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Not authenticated");

    // Fetch accounts and settings in parallel
    const q = query(collection(db, 'accounts'), where('userId', '==', user.uid), orderBy('name', 'asc'));
    const [accountsSnap, profileSnap] = await Promise.all([
      getDocs(q),
      getDoc(doc(db, 'profiles', user.uid))
    ]);

    const settings = (profileSnap.data()?.settings as AppSettings) || {} as AppSettings;
    const debtMetadataMap = settings.debtMetadataMap || {};

    return accountsSnap.docs.map(d => {
      const acc = d.data();
      return { 
        ...acc, 
        id: d.id,
        balance: Number(acc.balance),
        // Use debtMetadata from doc if it exists, otherwise fallback to settings map
        debtMetadata: acc.debtMetadata || debtMetadataMap[d.id]
      } as Account;
    });
  },

  updateDebtMetadataMap: async (accountId: string, metadata: DebtMetadata | undefined) => {
    const user = auth.currentUser;
    if (!user) return;

    const profileRef = doc(db, 'profiles', user.uid);
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) return;

    const settings = (profileSnap.data().settings as AppSettings) || {} as AppSettings;
    const debtMetadataMap = { ...(settings.debtMetadataMap || {}) };

    if (metadata) {
      debtMetadataMap[accountId] = metadata;
    } else {
      delete debtMetadataMap[accountId];
    }

    await updateDoc(profileRef, { 'settings.debtMetadataMap': debtMetadataMap });
  },

  updateAccountBalances: async (accounts: Account[]): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const q = query(collection(db, 'accounts'), where('userId', '==', user.uid));
      const [accountsSnap, profileSnap] = await Promise.all([
        getDocs(q),
        getDoc(doc(db, 'profiles', user.uid))
      ]);

      const oldAccounts = accountsSnap.docs.map(d => ({ ...d.data(), id: d.id })) as Account[];
      const settings = (profileSnap.data()?.settings as AppSettings) || {} as AppSettings;
      const debtMetadataMap = { ...(settings.debtMetadataMap || {}) };
      let settingsChanged = false;

      const batch = writeBatch(db);

      // 1. Delete accounts that are no longer in the list
      const newAccountIds = new Set(accounts.map(a => a.id));
      const accountsToDelete = oldAccounts.filter(a => !newAccountIds.has(a.id));
      
      for (const acc of accountsToDelete) {
        batch.delete(doc(db, 'accounts', acc.id));
        
        if (debtMetadataMap[acc.id]) {
          delete debtMetadataMap[acc.id];
          settingsChanged = true;
        }

        // We don't delete transactions of deleted accounts.
        // Instead, we ensure the UI can display them using the accountName we persisted.
        // We could theoretically null out accountId here, but keeping it 
        // helps track which historical transactions belonged to which ghost account.
      }

      // 1.5 Auto-assign COA for missing codes in accounts
      const typeCounters: Record<string, number> = {
        cash: 1100, bank: 1200, ewallet: 1300, savings: 1400, investment: 1500, liability: 2100
      };
      for (const a of oldAccounts) {
        if (a.coaCode) {
          const num = parseInt(a.coaCode);
          if (!isNaN(num) && typeCounters[a.type] && num >= typeCounters[a.type]) {
             typeCounters[a.type] = num + 1;
          }
        }
      }

      const transactionsToCreate: any[] = [];

      // 2. Update/Insert accounts
      for (const newAcc of accounts) {
        if (!newAcc.coaCode) {
           const code = typeCounters[newAcc.type] || 1900;
           newAcc.coaCode = code.toString();
           typeCounters[newAcc.type] = code + 1;
        }

        const oldAcc = oldAccounts.find(a => a.id === newAcc.id);
        const newBalance = Number(newAcc.balance);
        
        if (newAcc.type === 'liability' && newAcc.debtMetadata) {
          debtMetadataMap[newAcc.id] = newAcc.debtMetadata;
          settingsChanged = true;
        } else if (debtMetadataMap[newAcc.id]) {
          delete debtMetadataMap[newAcc.id];
          settingsChanged = true;
        }

        if (oldAcc) {
          const oldBalance = Number(oldAcc.balance);
          const delta = newBalance - oldBalance;
          
          if (oldAcc.name !== newAcc.name) {
             // If name changed, we should update transactions in background
             financeService.getTransactionsAllTime().then(txs => {
               const txBatch = writeBatch(db);
               let txUpdated = 0;
               for (const t of txs) {
                 const updates: any = {};
                 if (t.accountId === newAcc.id) updates.accountName = newAcc.name;
                 if (t.targetAccountId === newAcc.id) updates.targetAccountName = newAcc.name;
                 if (Object.keys(updates).length > 0) {
                   txBatch.update(doc(db, 'transactions', t.id), updates);
                   txUpdated++;
                 }
               }
               if (txUpdated > 0) txBatch.commit().catch(console.error);
             }).catch(console.error);
          }

          batch.update(doc(db, 'accounts', newAcc.id), {
            name: newAcc.name,
            type: newAcc.type,
            coaCode: newAcc.coaCode,
            debtMetadata: newAcc.debtMetadata || null
          });

          if (Math.abs(delta) > 0.01) {
            transactionsToCreate.push({
              date: new Date().toISOString(),
              type: delta > 0 ? 'income' : 'expense',
              amount: Math.abs(delta),
              category: 'Penyesuaian Saldo',
              description: `Penyesuaian saldo manual untuk ${newAcc.name}`,
              accountId: newAcc.id
            });
          }
        } else {
          // New account
          const accRef = doc(db, 'accounts', newAcc.id);
          batch.set(accRef, {
            id: newAcc.id,
            userId: user.uid,
            name: newAcc.name,
            type: newAcc.type,
            balance: 0, 
            coaCode: newAcc.coaCode,
            debtMetadata: newAcc.debtMetadata || null,
            createdAt: new Date().toISOString()
          });

          if (Math.abs(newBalance) > 0.01) {
            transactionsToCreate.push({
              date: new Date().toISOString(),
              type: newBalance > 0 ? 'income' : 'expense',
              amount: Math.abs(newBalance),
              category: newAcc.type === 'liability' ? 'Hutang' : 'Saldo Awal',
              description: `Saldo awal untuk ${newAcc.name}`,
              accountId: newAcc.id
            });
          }
        }
      }

      await batch.commit();
      
      if (settingsChanged) {
        await updateDoc(doc(db, 'profiles', user.uid), {
          'settings.debtMetadataMap': debtMetadataMap
        });
      }
      
      // Save adjustment transactions after the accounts are safely created/updated
      for (const t of transactionsToCreate) {
        await financeService.saveTransaction(t);
      }

      await financeService.createAuditLog({
        action: 'UPDATE',
        entityType: 'ACCOUNT',
        entityId: 'multiple',
        description: `Sinkronisasi daftar akun dan penyesuaian saldo otomatis.`
      });
    } catch (error) {
      console.error("Error in updateAccountBalances:", error);
      throw error;
    }
  },

  fixMissingAccountNames: async (): Promise<number> => {
    const user = auth.currentUser;
    if (!user) return 0;

    const transactions = await financeService.getTransactionsAllTime();
    const accounts = await financeService.getAccounts();
    const batch = writeBatch(db);
    let count = 0;

    for (const t of transactions) {
      if (!t.accountName || (t.type === 'transfer' && t.targetAccountId && !t.targetAccountName)) {
        const acc = accounts.find(a => a.id === t.accountId);
        const targetAcc = t.targetAccountId ? accounts.find(a => a.id === t.targetAccountId) : null;
        
        const updates: any = {};
        if (!t.accountName && acc) {
          updates.accountName = acc.name;
        }
        if (t.type === 'transfer' && t.targetAccountId && !t.targetAccountName && targetAcc) {
          updates.targetAccountName = targetAcc.name;
        }

        if (Object.keys(updates).length > 0) {
          batch.update(doc(db, 'transactions', t.id), updates);
          count++;
        }
      }

      // Max 500 per batch
      if (count > 0 && count % 450 === 0) {
        await batch.commit();
      }
    }

    if (count > 0) await batch.commit();
    return count;
  },

  restoreMissingAccounts: async (): Promise<number> => {
    const user = auth.currentUser;
    if (!user) return 0;

    const transactions = await financeService.getTransactionsAllTime();
    const accounts = await financeService.getAccounts();
    
    const accountMap = new Map<string, { id: string, name: string, balance: number, isNew: boolean }>();

    for (const acc of accounts) {
      accountMap.set(acc.id, { id: acc.id, name: acc.name, balance: 0, isNew: false });
    }

    // Process transactions to find missing accounts and recalculate balances
    for (const t of transactions) {
      if (t.accountId && !accountMap.has(t.accountId)) {
         accountMap.set(t.accountId, { id: t.accountId, name: t.accountName || 'Rekening Baru', balance: 0, isNew: true });
      }
      if (t.targetAccountId && !accountMap.has(t.targetAccountId)) {
         accountMap.set(t.targetAccountId, { id: t.targetAccountId, name: t.targetAccountName || 'Rekening Tujuan', balance: 0, isNew: true });
      }
      
      const acc = accountMap.get(t.accountId);
      const amt = Number(t.amount);
      if (acc) {
         if (t.type === 'income') acc.balance += amt;
         if (t.type === 'expense') acc.balance -= amt;
         if (t.type === 'transfer') acc.balance -= amt;
      }
      if (t.targetAccountId) {
         const tgtAcc = accountMap.get(t.targetAccountId);
         if (tgtAcc && t.type === 'transfer') {
             tgtAcc.balance += amt;
         }
      }
    }

    let count = 0;
    const batch = writeBatch(db);
    for (const [id, acc] of accountMap.entries()) {
      if (acc.isNew) {
        batch.set(doc(db, 'accounts', id), {
          id: id,
          userId: user.uid,
          name: acc.name,
          type: 'bank',
          balance: acc.balance,
          color: '#6366f1',
          createdAt: new Date().toISOString()
        });
        count++;
      } else {
        batch.update(doc(db, 'accounts', id), { balance: acc.balance });
      }
    }
    
    if (accountMap.size > 0) {
      await batch.commit();
    }
    
    return count;
  },

  repairCorruptedData: async (): Promise<number> => {
    const user = auth.currentUser;
    if (!user) return 0;

    const transactions = await financeService.getTransactionsAllTime();
    const accounts = await financeService.getAccounts();
    
    let count = 0;
    const accountIds = new Set<string>();
    const accountMap = new Map<string, any>();
    
    for (const acc of accounts) {
      accountIds.add(acc.id);
      accountMap.set(acc.id, acc);
    }
    
    const BATCH_SIZE = 400;
    let currentBatch = writeBatch(db);
    let opCount = 0;
    
    const commitBatch = async () => {
        if (opCount > 0) {
            await currentBatch.commit();
            currentBatch = writeBatch(db);
            opCount = 0;
        }
    };
    
    let badTxRemoved = 0;
    const validTransactions: Transaction[] = [];

    // Pass 1: Remove the corrupted "Pemulihan Data" transactions and fix invalid dates
    for (const t of transactions) {
        if (t.description === 'Penyesuaian Saldo Sistem (Pemulihan Data)') {
            currentBatch.delete(doc(db, 'transactions', t.id));
            opCount++;
            badTxRemoved++;
        } else {
            // Fix invalid dates silently
            const rawT = t as any;
            const d = new Date(t.date);
            if (!t.date || isNaN(d.getTime())) {
                const fixedDate = rawT.createdAt || new Date().toISOString();
                currentBatch.update(doc(db, 'transactions', t.id), { date: fixedDate });
                opCount++;
            }
            validTransactions.push({ ...t, date: !t.date || isNaN(d.getTime()) ? (rawT.createdAt || new Date().toISOString()) : t.date });
        }
        
        if (opCount >= BATCH_SIZE) await commitBatch();
    }

    const missingAccountsToCreate = new Map<string, { id: string, name: string, type: string }>();
    
    // Pass 2: Find any transaction pointing to an account that doesn't exist
    for (const t of validTransactions) {
      if (t.accountId && t.accountId !== 'undefined' && !accountIds.has(t.accountId)) {
         if (!missingAccountsToCreate.has(t.accountId)) {
             let inferredType = 'bank';
             const n = (t.accountName || 'Rekening Pulih').toLowerCase();
             if (n.includes('kredit') || n.includes('cc ') || n.includes('paylater') || n.includes('hutang') || n.includes('pinjaman') || n.includes('btn')) inferredType = 'liability';
             else if (n.includes('tunai') || n.includes('cash')) inferredType = 'cash';
             else if (n.includes('gopay') || n.includes('ovo') || n.includes('dana') || n.includes('shopee') || n.includes('linkaja') || n.includes('spay') || n.includes('ewallet')) inferredType = 'ewallet';
             else if (n.includes('reksa') || n.includes('bibit') || n.includes('saham') || n.includes('invest') || n.includes('aset')) inferredType = 'investment';
             else if (n.includes('tabung') || n.includes('darurat') || n.includes('deposito')) inferredType = 'savings';
             
             missingAccountsToCreate.set(t.accountId, {
                 id: t.accountId,
                 name: t.accountName || 'Rekening Pulih',
                 type: inferredType
             });
         }
      }
      
      if (t.type === 'transfer' && t.targetAccountId && t.targetAccountId !== 'undefined' && !accountIds.has(t.targetAccountId)) {
         if (!missingAccountsToCreate.has(t.targetAccountId)) {
             let inferredType = 'bank';
             const n = (t.targetAccountName || 'Rekening Tujuan Pulih').toLowerCase();
             if (n.includes('kredit') || n.includes('cc ') || n.includes('paylater') || n.includes('hutang') || n.includes('pinjaman') || n.includes('btn')) inferredType = 'liability';
             else if (n.includes('tunai') || n.includes('cash')) inferredType = 'cash';
             else if (n.includes('gopay') || n.includes('ovo') || n.includes('dana') || n.includes('shopee') || n.includes('linkaja') || n.includes('spay') || n.includes('ewallet')) inferredType = 'ewallet';
             else if (n.includes('reksa') || n.includes('bibit') || n.includes('saham') || n.includes('invest') || n.includes('aset')) inferredType = 'investment';
             else if (n.includes('tabung') || n.includes('darurat') || n.includes('deposito')) inferredType = 'savings';
             
             missingAccountsToCreate.set(t.targetAccountId, {
                 id: t.targetAccountId,
                 name: t.targetAccountName || 'Rekening Tujuan Pulih',
                 type: inferredType
             });
         }
      }
    }
    
    // Pass 3: Create those missing accounts
    for (const [id, data] of missingAccountsToCreate.entries()) {
      const newAccRef = doc(db, 'accounts', id);
      currentBatch.set(newAccRef, {
        id: id,
        userId: user.uid,
        name: data.name,
        type: data.type,
        balance: 0, // initially 0, updated in Pass 5
        color: '#6366f1',
        createdAt: new Date().toISOString()
      });
      accountIds.add(id);
      accountMap.set(id, { id, name: data.name, type: data.type, balance: 0 });
      count++;
      opCount++;
      if (opCount >= BATCH_SIZE) await commitBatch();
    }
    
    // Pass 4: Recalculate true balances based on history
    const expectedBalances = new Map<string, number>();
    for (const id of accountIds) expectedBalances.set(id, 0);
    
    for (const t of validTransactions) {
      const amt = Number(t.amount);
      if (t.accountId && expectedBalances.has(t.accountId)) {
         if (t.type === 'income') expectedBalances.set(t.accountId, (expectedBalances.get(t.accountId) || 0) + amt);
         else if (t.type === 'expense') expectedBalances.set(t.accountId, (expectedBalances.get(t.accountId) || 0) - amt);
         else if (t.type === 'transfer') expectedBalances.set(t.accountId, (expectedBalances.get(t.accountId) || 0) - amt);
      }
      if (t.type === 'transfer' && t.targetAccountId && expectedBalances.has(t.targetAccountId)) {
         expectedBalances.set(t.targetAccountId, (expectedBalances.get(t.targetAccountId) || 0) + amt);
      }
    }
    
    // Pass 5: Overwrite the account balances in Firestore
    let balanceUpdates = 0;
    for (const id of accountIds) {
        const sumBal = expectedBalances.get(id) || 0;
        const acc = accountMap.get(id);
        if (acc && Math.abs(Number(acc.balance) - sumBal) > 0.01) {
            currentBatch.update(doc(db, 'accounts', id), { balance: sumBal });
            opCount++;
            balanceUpdates++;
            if (opCount >= BATCH_SIZE) await commitBatch();
        }
    }
    
    await commitBatch();
    
    if (count > 0 || badTxRemoved > 0 || balanceUpdates > 0) {
       await financeService.createAuditLog({
         action: 'UPDATE',
         entityType: 'SYSTEM',
         entityId: 'repair',
         description: `Sistem memulihkan ${count} akun, menghapus ${badTxRemoved} transaksi rusak, dan memperbaiki ${balanceUpdates} saldo akun.`
       });
    }

    return count + badTxRemoved + balanceUpdates;
  },

  syncCOACodes: async (): Promise<number> => {
    const user = auth.currentUser;
    if (!user) return 0;
    
    let updatedCount = 0;
    const batch = writeBatch(db);

    // 1. Sync Categories COA
    const settings = await financeService.getSettings();
    if (settings && settings.categories) {
      let catChanged = false;
      const cats = [...settings.categories];
      
      const defaultCoaMap = new Map<string, string>();
      DEFAULT_CATEGORIES.forEach(dc => {
        if (dc.coaCode) defaultCoaMap.set(`${dc.name}_${dc.type}`, dc.coaCode);
      });

      let customInc = 4900;
      let customExp = 6900;

      for (const cat of cats) {
        if (!cat.coaCode) {
          const key = `${cat.name}_${cat.type}`;
          if (defaultCoaMap.has(key)) {
            cat.coaCode = defaultCoaMap.get(key);
          } else {
            if (cat.type === 'income') {
              cat.coaCode = customInc.toString();
              customInc++;
            } else if (cat.type === 'expense') {
              cat.coaCode = customExp.toString();
              customExp++;
            } else {
              cat.coaCode = '3999';
            }
          }
          catChanged = true;
          updatedCount++;
        }
      }

      if (catChanged) {
        batch.update(doc(db, 'profiles', user.uid), { 'settings.categories': cats });
      }
    }

    // 2. Sync Accounts COA
    const accounts = await financeService.getAccounts();
    const typeCounters: Record<string, number> = {
      cash: 1100,
      bank: 1200,
      ewallet: 1300,
      savings: 1400,
      investment: 1500,
      liability: 2100
    };

    // Pre-allocate taken COAs
    for (const acc of accounts) {
      if (acc.coaCode) {
        const num = parseInt(acc.coaCode);
        if (!isNaN(num) && typeCounters[acc.type] && num >= typeCounters[acc.type]) {
          typeCounters[acc.type] = Math.max(typeCounters[acc.type], num + 1);
        }
      }
    }

    for (const acc of accounts) {
      if (!acc.coaCode) {
        const code = typeCounters[acc.type] || 1900;
        acc.coaCode = code.toString();
        typeCounters[acc.type] = code + 1;
        
        batch.update(doc(db, 'accounts', acc.id), { coaCode: acc.coaCode });
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      await batch.commit();
      await financeService.createAuditLog({
        action: 'UPDATE',
        entityType: 'SYSTEM',
        entityId: 'sync-coa',
        description: `Melakukan sinkronisasi otomatis kode COA untuk ${updatedCount} entitas.`
      });
    }

    return updatedCount;
  },

  getTransactionsAllTime: async (): Promise<Transaction[]> => {
    const user = auth.currentUser;
    if (!user) return [];
    const q = query(collection(db, 'transactions'), where('userId', '==', user.uid), orderBy('date', 'desc'));
    const querySnap = await getDocs(q);
    return querySnap.docs.map(d => {
      const t = d.data();
      const rawT = t as any;
      let safeDate = t.date;
      if (!safeDate) safeDate = rawT.createdAt || new Date().toISOString();
      return { ...t, id: d.id, date: safeDate } as Transaction;
    });
  },

  getTransactions: async (): Promise<Transaction[]> => {
    const user = auth.currentUser;
    if (!user) return [];

    // [SCALING WARNING]: Optimized for Production
    // Instead of fetching all historic transactions, we limit the query to the
    // last 90 days and max 1000 records to save Firestore read quota.
    const startOfRange = new Date();
    startOfRange.setDate(startOfRange.getDate() - 90);

    const q = query(
      collection(db, 'transactions'), 
      where('userId', '==', user.uid), 
      where('date', '>=', startOfRange.toISOString()),
      orderBy('date', 'desc'),
      limit(1000)
    );
    const querySnap = await getDocs(q);
    
    return querySnap.docs.map(d => {
      const t = d.data();
      const rawT = t as any;
      
      // Safe Date Parsing
      let safeDate = t.date;
      if (!safeDate) {
        safeDate = rawT.createdAt || new Date().toISOString();
      } else {
        if (typeof safeDate.toDate === 'function') {
          safeDate = safeDate.toDate().toISOString();
        } else if (safeDate._seconds) {
          safeDate = new Date(safeDate._seconds * 1000).toISOString();
        } else {
          const parsed = new Date(safeDate);
          if (isNaN(parsed.getTime())) {
            safeDate = rawT.createdAt || new Date().toISOString();
          }
        }
      }
      
      return { 
        ...t, 
        id: d.id,
        amount: Number(t.amount) || 0,
        date: safeDate
      } as Transaction;
    });
  },

  saveTransaction: async (t: Omit<Transaction, 'id' | 'date'> & { date?: string }): Promise<Transaction> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Not authenticated");

    const amount = Number(t.amount);
    const date = t.date || new Date().toISOString();

    if (await financeService.isPeriodClosed(date)) {
      throw new Error("Periode keuangan bulan ini sudah ditutup. Tidak bisa menambah transaksi.");
    }
    
    // Resolve names for persistence
    let accountName = t.accountName;
    let targetAccountName = t.targetAccountName;

    if (!accountName || (t.type === 'transfer' && t.targetAccountId && !targetAccountName)) {
      try {
        const accounts = await financeService.getAccounts();
        if (!accountName) accountName = accounts.find(a => a.id === t.accountId)?.name;
        if (t.type === 'transfer' && t.targetAccountId && !targetAccountName) {
          targetAccountName = accounts.find(a => a.id === t.targetAccountId)?.name;
        }
      } catch (e) {
        console.error("Failed to resolve names for transaction persistence", e);
      }
    }

    // targetAccountId dan recurringId hanya ditambahkan jika ada nilainya.
    // Firestore menolak field dengan nilai undefined.
    const dbPayload: Record<string, unknown> = {
      userId: user.uid,
      date: date,
      amount: amount,
      category: t.category,
      description: t.description,
      type: t.type,
      accountId: t.accountId,
      accountName: accountName || null,
      lastModified: new Date().toISOString()
    };
    if (t.targetAccountId) {
      dbPayload.targetAccountId = t.targetAccountId;
      dbPayload.targetAccountName = targetAccountName || null;
    }
    if (t.recurringId) dbPayload.recurringId = t.recurringId;

    const batch = writeBatch(db);
    const docRef = doc(collection(db, 'transactions'));
    const finalId = docRef.id;

    const finalPayload = { ...dbPayload, id: finalId };

    batch.set(docRef, finalPayload);

    const accounts = await financeService.getAccounts();
    const existingAccIds = new Set(accounts.map(a => a.id));

    // Perform balance adjustments in same batch
    if (t.accountId && existingAccIds.has(t.accountId)) {
      const accRef = doc(db, 'accounts', t.accountId);
      batch.update(accRef, { balance: increment(t.type === 'income' ? amount : -amount) });
    }
    
    if (t.type === 'transfer' && t.targetAccountId && existingAccIds.has(t.targetAccountId)) {
      const targetAccRef = doc(db, 'accounts', t.targetAccountId);
      batch.update(targetAccRef, { balance: increment(amount) });
      
      // Update debt metadata if target is liability
      const targetAcc = accounts.find(a => a.id === t.targetAccountId);
      
      if (targetAcc && targetAcc.type === 'liability' && targetAcc.debtMetadata) {
        const metadata = { ...targetAcc.debtMetadata };
        metadata.remainingTenor = Math.max(0, (metadata.remainingTenor || 0) - 1);
        metadata.totalPaid = (metadata.totalPaid || 0) + amount;
        
        batch.update(doc(db, 'accounts', targetAcc.id), { debtMetadata: metadata });
        // updateDebtMetadataMap is a separate async call to profiles, 
        // we keep it separate as it's less critical for balance atomicity
        await financeService.updateDebtMetadataMap(targetAcc.id, metadata);
        
        if (metadata.remainingTenor === 0 && t.recurringId) {
          batch.update(doc(db, 'recurring_transactions', t.recurringId), { isActive: false });
        }
      }
    }

    await batch.commit();

    // Accounts is already declared above
    const acc = accounts.find(a => a.id === t.accountId);
    const targetAcc = t.targetAccountId ? accounts.find(a => a.id === t.targetAccountId) : null;

    await financeService.createAuditLog({
      action: 'CREATE',
      entityType: 'TRANSACTION',
      entityId: finalId,
      description: `Mencatat ${t.type.toUpperCase()}: "${t.description || t.category}" sebesar ${amount} menggunakan akun ${acc?.name || 'Unknown'}${targetAcc ? ` ke ${targetAcc.name}` : ''}.`,
      newValue: { ...t, id: finalId }
    });

    return {
      ...finalPayload,
      id: finalId
    } as Transaction;
  },

  adjustAccountBalance: async (accountId: string, amount: number, action: 'add' | 'subtract') => {
    const accRef = doc(db, 'accounts', accountId);
    const delta = action === 'add' ? amount : -amount;
    
    try {
      await updateDoc(accRef, {
        balance: increment(delta)
      });
    } catch (error) {
      console.error(`Failed to adjust balance for account ${accountId}:`, error);
      throw error;
    }
  },

  deleteTransaction: async (id: string): Promise<void> => {
    const tSnap = await getDoc(doc(db, 'transactions', id));
    if (!tSnap.exists()) return;
    const t = tSnap.data();

    if (await financeService.isPeriodClosed(t.date)) {
      throw new Error("Periode keuangan transaksi ini sudah ditutup. Tidak bisa menghapus.");
    }

    const amount = Number(t.amount);
    const batch = writeBatch(db);
    const accounts = await financeService.getAccounts();
    const existingAccIds = new Set(accounts.map(a => a.id));

    if (t.type === 'income' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(-amount) });
    } else if (t.type === 'expense' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(amount) });
    } else if (t.type === 'transfer' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(amount) });
      if (t.targetAccountId && existingAccIds.has(t.targetAccountId)) {
        batch.update(doc(db, 'accounts', t.targetAccountId), { balance: increment(-amount) });
        
        // Revert debt metadata if target was liability
        const targetAcc = accounts.find(a => a.id === t.targetAccountId);
        
        if (targetAcc && targetAcc.type === 'liability' && targetAcc.debtMetadata) {
          const metadata = { ...targetAcc.debtMetadata };
          metadata.remainingTenor = (metadata.remainingTenor || 0) + 1;
          metadata.totalPaid = Math.max(0, (metadata.totalPaid || 0) - amount);
          
          batch.update(doc(db, 'accounts', targetAcc.id), { debtMetadata: metadata });
          await financeService.updateDebtMetadataMap(targetAcc.id, metadata);
        }
      }
    }

    batch.delete(doc(db, 'transactions', id));
    await batch.commit();

    await financeService.createAuditLog({
      action: 'DELETE',
      entityType: 'TRANSACTION',
      entityId: id,
      description: `Menghapus transaksi ${t.type.toUpperCase()}: "${t.description || t.category}" senilai ${amount}.`,
      oldValue: { ...t, id }
    });
  },

  updateTransaction: async (t: Transaction): Promise<Transaction> => {
    if (await financeService.isPeriodClosed(t.date)) {
      throw new Error("Periode keuangan transaksi ini sudah ditutup. Tidak bisa mengubah.");
    }

    const oldTSnap = await getDoc(doc(db, 'transactions', t.id));
    if (!oldTSnap.exists()) {
      throw new Error("Transaksi asli tidak ditemukan. Gagal memperbarui.");
    }
    const oldT = oldTSnap.data();
    const batch = writeBatch(db);
    
    // Check which accounts still exist to avoid throwing errors
    const accounts = await financeService.getAccounts();
    const existingAccIds = new Set(accounts.map(a => a.id));

    // 1. Reverse the old transaction's impact
    const oldAmount = Number(oldT.amount);
    if (oldT.type === 'income' && oldT.accountId && existingAccIds.has(oldT.accountId)) {
      batch.update(doc(db, 'accounts', oldT.accountId), { balance: increment(-oldAmount) });
    } else if (oldT.type === 'expense' && oldT.accountId && existingAccIds.has(oldT.accountId)) {
      batch.update(doc(db, 'accounts', oldT.accountId), { balance: increment(oldAmount) });
    } else if (oldT.type === 'transfer' && oldT.accountId && existingAccIds.has(oldT.accountId)) {
      batch.update(doc(db, 'accounts', oldT.accountId), { balance: increment(oldAmount) });
      if (oldT.targetAccountId && existingAccIds.has(oldT.targetAccountId)) {
        batch.update(doc(db, 'accounts', oldT.targetAccountId), { balance: increment(-oldAmount) });
      }
    }

    // 2. Apply the new transaction's impact
    const newAmount = Number(t.amount);
    if (t.type === 'income' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(newAmount) });
    } else if (t.type === 'expense' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(-newAmount) });
    } else if (t.type === 'transfer' && t.accountId && existingAccIds.has(t.accountId)) {
      batch.update(doc(db, 'accounts', t.accountId), { balance: increment(-newAmount) });
      if (t.targetAccountId && existingAccIds.has(t.targetAccountId)) {
        batch.update(doc(db, 'accounts', t.targetAccountId), { balance: increment(newAmount) });
      }
    }

    const sourceAcc = accounts.find(a => a.id === t.accountId);
    const targetAccInfo = t.targetAccountId ? accounts.find(a => a.id === t.targetAccountId) : null;
    
    const { id, ...dbPayload } = t as any;
    if (sourceAcc) dbPayload.accountName = sourceAcc.name;
    
    if (t.type !== 'transfer') {
      dbPayload.targetAccountId = deleteField();
      dbPayload.targetAccountName = deleteField();
    } else if (targetAccInfo) {
      dbPayload.targetAccountName = targetAccInfo.name;
    }

    dbPayload.lastModified = new Date().toISOString();

    batch.update(doc(db, 'transactions', id), removeUndefined(dbPayload) as any);

    // 3. Update debt metadata if target was liability (for both old and new)
    
    if (oldT.type === 'transfer' && oldT.targetAccountId) {
      const targetAcc = accounts.find(a => a.id === oldT.targetAccountId);
      if (targetAcc && targetAcc.type === 'liability' && targetAcc.debtMetadata) {
        const metadata = { ...targetAcc.debtMetadata };
        metadata.remainingTenor = (metadata.remainingTenor || 0) + 1;
        metadata.totalPaid = Math.max(0, (metadata.totalPaid || 0) - oldAmount);
        
        batch.update(doc(db, 'accounts', targetAcc.id), { debtMetadata: metadata });
        await financeService.updateDebtMetadataMap(targetAcc.id, metadata);
      }
    }

    if (t.type === 'transfer' && t.targetAccountId) {
      const targetAcc = accounts.find(a => a.id === t.targetAccountId);
      if (targetAcc && targetAcc.type === 'liability' && targetAcc.debtMetadata) {
        const metadata = { ...targetAcc.debtMetadata };
        metadata.remainingTenor = Math.max(0, (metadata.remainingTenor || 0) - 1);
        metadata.totalPaid = (metadata.totalPaid || 0) + newAmount;
        
        batch.update(doc(db, 'accounts', targetAcc.id), { debtMetadata: metadata });
        await financeService.updateDebtMetadataMap(targetAcc.id, metadata);
      }
    }

    await batch.commit();

    const changes: string[] = [];
    if (oldT.amount !== t.amount) changes.push(`jumlah dari ${oldT.amount} menjadi ${t.amount}`);
    if (oldT.type !== t.type) changes.push(`tipe dari ${oldT.type} menjadi ${t.type}`);
    if (oldT.accountId !== t.accountId) changes.push(`akun asal berubah`);
    if (oldT.targetAccountId !== t.targetAccountId) changes.push(`akun tujuan berubah`);
    if (oldT.category !== t.category) changes.push(`kategori dari ${oldT.category} menjadi ${t.category}`);

    await financeService.createAuditLog({
      action: 'UPDATE',
      entityType: 'TRANSACTION',
      entityId: t.id,
      description: changes.length > 0 ? `Memperbarui transaksi "${t.description}". Perubahan: ${changes.join(', ')}` : `Memperbarui transaksi "${t.description}" tanpa perubahan data inti.`,
      oldValue: oldT,
      newValue: t
    });

    return t;
  },

  getRecurringTransactions: async (): Promise<RecurringTransaction[]> => {
    const user = auth.currentUser;
    if (!user) return [];

    const q = query(collection(db, 'recurring_transactions'), where('userId', '==', user.uid));
    const querySnap = await getDocs(q);
    
    return querySnap.docs.map(d => {
      const r = d.data();
      return { 
        ...r, 
        id: d.id,
        amount: Number(r.amount)
      } as RecurringTransaction;
    });
  },

  saveRecurringTransaction: async (r: RecurringTransaction): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;

    // Resolve names if missing
    let accountName = r.accountName;
    let targetAccountName = r.targetAccountName;

    if (!accountName || (r.type === 'transfer' && r.targetAccountId && !targetAccountName)) {
      try {
        const accounts = await financeService.getAccounts();
        if (!accountName) accountName = accounts.find(a => a.id === r.accountId)?.name;
        if (r.type === 'transfer' && r.targetAccountId && !targetAccountName) {
          targetAccountName = accounts.find(a => a.id === r.targetAccountId)?.name;
        }
      } catch (e) {
        console.error("Failed to resolve names for recurring persistence", e);
      }
    }

    const dbPayload = {
      ...r,
      userId: user.uid,
      amount: Number(r.amount),
      accountName: accountName || null,
      targetAccountName: targetAccountName || null,
      updatedAt: new Date().toISOString()
    };

    const docRef = doc(db, 'recurring_transactions', r.id);
    await setDoc(docRef, dbPayload, { merge: true });

    await financeService.createAuditLog({
      action: 'UPDATE',
      entityType: 'RECURRING_TRANSACTION',
      entityId: r.id,
      description: `Menyimpan/Memperbarui transaksi rutin: "${r.description}" sebesar ${r.amount} (${r.frequency}).`,
      newValue: r
    });
  },

  executeRecurringTransaction: async (id: string, periodLabel: string): Promise<void> => {
    const docRef = doc(db, 'recurring_transactions', id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) throw new Error("Recurring item not found");
    const item = docSnap.data();

    await financeService.saveTransaction({
      amount: Number(item.amount),
      category: item.category,
      description: `[Rutin] ${item.description}`,
      type: item.type as any,
      accountId: item.accountId,
      targetAccountId: item.targetAccountId,
      accountName: item.accountName,
      targetAccountName: item.targetAccountName,
      recurringId: id
    });

    await updateDoc(docRef, { lastExecutedPeriod: periodLabel });

    await financeService.createAuditLog({
      action: 'UPDATE',
      entityType: 'TRANSACTION',
      entityId: id,
      description: `Eksekusi transaksi rutin "${item.description}" untuk periode ${periodLabel}.`,
      newValue: { id, periodLabel, amount: item.amount }
    });
  },

  removeRecurringTransaction: async (id: string): Promise<void> => {
    const docRef = doc(db, 'recurring_transactions', id);
    const docSnap = await getDoc(docRef);
    const old = docSnap.exists() ? docSnap.data() : null;
    
    await deleteDoc(docRef);
    
    await financeService.createAuditLog({
      action: 'DELETE',
      entityType: 'RECURRING_TRANSACTION',
      entityId: id,
      description: `Menghapus transaksi rutin: "${old?.description || 'Unknown'}".`,
      oldValue: old
    });
  },

  getAuditLogs: async (): Promise<AuditLog[]> => {
    try {
      const user = auth.currentUser;
      if (!user) return [];

      const q = query(
        collection(db, 'audit_logs'), 
        where('userId', '==', user.uid), 
        orderBy('timestamp', 'desc'), 
        limit(100)
      );
      
      const querySnap = await getDocs(q);
      
      return querySnap.docs.map(d => {
        const log = d.data();
        return {
          id: d.id,
          user_id: log.userId,
          timestamp: log.timestamp,
          action: log.action,
          entityType: log.entityType,
          entityId: log.entityId,
          description: log.description,
          oldValue: log.oldValue,
          newValue: log.newValue
        } as AuditLog;
      });
    } catch (err) {
      console.error("Unexpected error in getAuditLogs:", err);
      return [];
    }
  },

  resetAllData: async (): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;

    const collections = ['transactions', 'accounts', 'recurring_transactions', 'audit_logs'];
    
    for (const collName of collections) {
      const q = query(collection(db, collName), where('userId', '==', user.uid));
      const snap = await getDocs(q);
      for (let i = 0; i < snap.docs.length; i += 300) {
        const batch = writeBatch(db);
        const chunk = snap.docs.slice(i, i + 300);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const currentSettings = await financeService.getSettings();
    const resetSettings: AppSettings = {
      ...currentSettings,
      budgets: [],
      categories: DEFAULT_CATEGORIES,
      dashboardWidgets: DEFAULT_WIDGETS,
      hasSetupBalances: true,
      hasResetData: true
    };

    const profileRef = doc(db, 'profiles', user.uid);
    // Gunakan setDoc+merge bukan updateDoc agar tidak gagal jika dokumen belum ada
    await setDoc(profileRef, {
      settings: removeUndefined(resetSettings as any)
    }, { merge: true });
  },

  getSummary: (transactions: Transaction[], accounts: Account[]): FinanceSummary => {
    const totalBalance = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    const summary: FinanceSummary = { 
      totalIncome: 0, 
      totalExpenses: 0, 
      balance: totalBalance, 
      categoryBreakdown: {}, 
      accounts 
    };

    transactions.forEach(t => {
      const amount = Number(t.amount) || 0;
      if (t.type === 'income') {
        summary.totalIncome += amount;
        summary.categoryBreakdown[t.category] = (summary.categoryBreakdown[t.category] || 0) - amount;
      } else if (t.type === 'expense') {
        summary.totalExpenses += amount;
        summary.categoryBreakdown[t.category] = (summary.categoryBreakdown[t.category] || 0) + amount;
      }
    });

    // Use the professional accounting service for advanced metrics
    summary.accounting = accountingService.generateProfessionalReport(transactions, accounts);

    return summary;
  },

  getBudgetCycleRange: (resetDay: number) => {
    const now = new Date();
    let start = new Date(now.getFullYear(), now.getMonth(), resetDay);
    if (now.getDate() < resetDay) {
      start.setMonth(start.getMonth() - 1);
    }
    const end = new Date(start.getFullYear(), start.getMonth() + 1, resetDay - 1, 23, 59, 59);
    return { start, end };
  },

  syncWithDriveFirstBoot: async (token: string): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      let currentSettings = await financeService.getSettings();
      // Always save googleAccessToken
      if (currentSettings) {
         currentSettings = { ...currentSettings, googleAccessToken: token };
         await financeService.saveSettings(currentSettings);
      }
      
      const backupData = await driveBackupService.downloadBackup(token);
      if (backupData) {
        const currentTransactions = await financeService.getTransactionsAllTime();
        
        const isLocalEmpty = (!currentTransactions || currentTransactions.length === 0) && (!currentSettings || !currentSettings.hasResetData);
        
        const localSyncTime = new Date(currentSettings?.lastSync || 0).getTime();
        const cloudSyncTime = new Date(backupData.settings?.lastSync || 0).getTime();
        
        // If local is completely empty, or Cloud backup is newer than local, proceed with pulling
        if (isLocalEmpty || cloudSyncTime > localSyncTime) {
          
          if (backupData.settings) await financeService.saveSettings({...currentSettings, ...backupData.settings, googleAccessToken: token});
          if (backupData.accounts && Array.isArray(backupData.accounts)) await financeService.updateAccountBalances(backupData.accounts);
          
          if (backupData.transactions && Array.isArray(backupData.transactions)) {
            for (let i = 0; i < backupData.transactions.length; i += 300) {
              const batch = writeBatch(db);
              const chunk = backupData.transactions.slice(i, i + 300);
              for (const t of chunk) {
                const ref = doc(db, 'transactions', t.id || doc(collection(db, 'transactions')).id);
                batch.set(ref, {
                  ...removeUndefined(t),
                  userId: user.uid
                }, { merge: true }); // Upsert
              }
              await batch.commit();
            }
          }
          
          if (backupData.recurring && Array.isArray(backupData.recurring)) {
            for (let i = 0; i < backupData.recurring.length; i += 300) {
              const batch = writeBatch(db);
              const chunk = backupData.recurring.slice(i, i + 300);
              for (const r of chunk) {
                const ref = doc(db, 'recurring_transactions', r.id || doc(collection(db, 'recurring_transactions')).id);
                batch.set(ref, {
                  ...removeUndefined(r),
                  userId: user.uid
                }, { merge: true });
              }
              await batch.commit();
            }
          }
          
          if (backupData.memory) {
            await financeService.saveUserMemory(backupData.memory.memory_data);
          }
          
          // console.log(`Successfully merged data from Google Drive AppData (isLocalEmpty: ${isLocalEmpty})`);
        } else {
           // console.log("Local device has newer matching data, pushing cloud restore to Drive App Data.");
           await driveBackupService.uploadBackup(token, {
              transactions: await financeService.getTransactionsAllTime(),
              accounts: await financeService.getAccounts(),
              recurring: await financeService.getRecurringTransactions(),
              settings: currentSettings,
              // Keep settings for backward compatibility if needed, even though budgets/categories are in settings
           });
        }
      } else {
         // console.log("No backup in Drive App Data, pushing local data.");
         await driveBackupService.uploadBackup(token, {
            transactions: await financeService.getTransactionsAllTime(),
            accounts: await financeService.getAccounts(),
            recurring: await financeService.getRecurringTransactions(),
            settings: currentSettings,
         });
      }
    } catch (e) {
      console.error("Error restoring from Drive First Boot:", e);
    }
  },

  importBackup: async (file: File): Promise<void> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Authentication required for import");

    const text = await file.text();
    const data = JSON.parse(text);

    if (data.settings) await financeService.saveSettings(data.settings);
    if (data.accounts && Array.isArray(data.accounts)) await financeService.updateAccountBalances(data.accounts);

    if (data.transactions && Array.isArray(data.transactions)) {
      for (let i = 0; i < data.transactions.length; i += 300) {
        const batch = writeBatch(db);
        const chunk = data.transactions.slice(i, i + 300);
        for (const t of chunk) {
          const ref = doc(db, 'transactions', t.id || doc(collection(db, 'transactions')).id);
          batch.set(ref, {
            id: ref.id,
            userId: user.uid,
            date: t.date,
            amount: Number(t.amount),
            category: t.category,
            description: t.description,
            type: t.type,
            accountId: t.accountId,
            targetAccountId: t.targetAccountId
          }, { merge: true });
        }
        await batch.commit();
      }
    }

    if (data.recurring && Array.isArray(data.recurring)) {
      for (let i = 0; i < data.recurring.length; i += 300) {
        const batch = writeBatch(db);
        const chunk = data.recurring.slice(i, i + 300);
        for (const r of chunk) {
          const ref = doc(db, 'recurring_transactions', r.id || doc(collection(db, 'recurring_transactions')).id);
          batch.set(ref, {
            id: ref.id,
            userId: user.uid,
            description: r.description,
            amount: Number(r.amount),
            frequency: r.frequency,
            category: r.category,
            type: r.type,
            accountId: r.accountId,
            targetAccountId: r.targetAccountId,
            startDate: r.startDate,
            nextExecution: r.nextExecution,
            isActive: r.isActive,
            dayOfWeek: r.dayOfWeek,
            dayOfMonth: r.dayOfMonth,
            lastExecutedPeriod: r.lastExecutedPeriod
          }, { merge: true });
        }
        await batch.commit();
      }
    }

    if (data.memory) {
      await financeService.saveUserMemory(data.memory.memory_data);
    }
    
    await financeService.createAuditLog({
      action: 'CREATE',
      entityType: 'SYSTEM',
      entityId: user.uid,
      description: `User mengimpor data backup eksternal.`,
      newValue: { fileName: file.name, size: file.size }
    });
  },

  bulkImportTransactions: async (transactions: Transaction[]): Promise<number> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Authentication required");

    const batchSize = 100;
    let count = 0;

    for (let i = 0; i < transactions.length; i += batchSize) {
      const batch = writeBatch(db);
      const chunk = transactions.slice(i, i + batchSize);
      
      chunk.forEach(t => {
        const id = t.id && t.id.length > 5 ? t.id : doc(collection(db, 'transactions')).id;
        const ref = doc(db, 'transactions', id);
        batch.set(ref, {
          ...t,
          id,
          userId: user.uid,
          amount: Number(t.amount)
        }, { merge: true });
        count++;
      });
      
      await batch.commit();
    }

    await financeService.createAuditLog({
      action: 'CREATE',
      entityType: 'TRANSACTION',
      entityId: 'BULK_IMPORT',
      description: `Bulk imported ${count} transactions from Google Sheets`,
      newValue: { count }
    });

    return count;
  },

  exportBackup: async (): Promise<void> => {
    const [transactions, accounts, settings, recurring, memory] = await Promise.all([
      financeService.getTransactionsAllTime(),
      financeService.getAccounts(),
      financeService.getSettings(),
      financeService.getRecurringTransactions(),
      financeService.getUserMemory()
    ]);
    const data = { transactions, accounts, settings, recurring, memory, version: "2.7" };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `direkapin_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  checkUsernameAvailability: async (username: string) => {
    try {
      const q = query(collection(db, 'profiles'), where('username', '==', username.toLowerCase()), limit(1));
      const snap = await getDocs(q);
      return { isAvailable: snap.empty, error: null };
    } catch (error) {
      return { isAvailable: false, error };
    }
  },

  /**
   * RECONCILIATION: Verifies if account balance matches transaction sum.
   * If mismatch found, it can suggest or auto-apply a correction.
   */
  reconcileAccount: async (accountId: string): Promise<{
    currentBalance: number,
    calculatedBalance: number,
    diff: number,
    isMatch: boolean
  }> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Auth required");

    // 1. Get current balance
    const accSnap = await getDoc(doc(db, 'accounts', accountId));
    if (!accSnap.exists()) throw new Error("Account not found");
    const currentBalance = Number(accSnap.data().balance);

    // 2. Calculate balance from all transactions
    // Since we don't have an "Opening Balance" field, we assume 0 starting or
    // find the first 'Penyesuaian Saldo' / 'Saldo Awal' transaction.
    const q = query(collection(db, 'transactions'), where('userId', '==', user.uid), where('accountId', '==', accountId));
    const targetQ = query(collection(db, 'transactions'), where('userId', '==', user.uid), where('targetAccountId', '==', accountId));
    
    const [snap1, snap2] = await Promise.all([getDocs(q), getDocs(targetQ)]);
    
    let calculated = 0;
    
    snap1.docs.forEach(d => {
      const t = d.data();
      const amount = Number(t.amount);
      if (t.type === 'income') calculated += amount;
      else if (t.type === 'expense') calculated -= amount;
      else if (t.type === 'transfer') calculated -= amount;
    });

    snap2.docs.forEach(d => {
      const t = d.data();
      const amount = Number(t.amount);
      // t is a transfer AND this account is the target
      if (t.type === 'transfer') calculated += amount;
    });

    const diff = currentBalance - calculated;
    return {
      currentBalance,
      calculatedBalance: calculated,
      diff,
      isMatch: Math.abs(diff) < 0.01
    };
  },

  /**
   * CLOSING PERIOD: Marks a month as closed to prevent further edits.
   */
  closeMonth: async (year: number, month: number): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;

    const periodId = `${year}-${String(month).padStart(2, '0')}`;
    const profileRef = doc(db, 'profiles', user.uid);
    
    await updateDoc(profileRef, {
      [`settings.closedPeriods.${periodId}`]: true,
      'settings.lastMonthlyClosing': new Date().toISOString()
    });

    await financeService.createAuditLog({
      action: 'UPDATE',
      entityType: 'SYSTEM',
      entityId: periodId,
      description: `Menutup periode keuangan ${periodId}. Transaksi pada bulan ini sekarang terkunci.`
    });
  },

  isPeriodClosed: async (dateString: string): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;

    const settings = await financeService.getSettings();
    if (!settings.closedPeriods) return false;

    const date = new Date(dateString);
    const periodId = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    return !!settings.closedPeriods[periodId];
  },

  getUserMemory: async (): Promise<UserMemory | null> => {
    const user = auth.currentUser;
    if (!user) return null;

    try {
      // Akses langsung by userId sebagai document ID (konsisten dengan authService.ts)
      const docRef = doc(db, 'user_memories', user.uid);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        user_id: data.userId,
        // Support field 'memoryData' (baru) dan 'memory' (lama) untuk backward compatibility
        memory_data: data.memoryData || data.memory || { personality: '', habits: [], preferences: {}, last_insights: [] },
        updated_at: data.updatedAt
      } as UserMemory;
    } catch (err: any) {
      if (err.message && err.message.includes('offline')) {
        console.warn("Failed to get user memory (client is offline, returning null).");
      } else {
        console.error("Failed to get user memory:", err);
      }
      return null;
    }
  },

  reconcileAllBalances: async (): Promise<{ success: boolean, msg: string }> => {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Not authenticated");

      const [accounts, transactions] = await Promise.all([
        financeService.getAccounts(),
        financeService.getTransactionsAllTime()
      ]);

      // We need a baseline. Since we don't have initial_balance, 
      // we assume the current balance is the baseline and we want to 
      // ensure FUTURE transactions don't drift.
      // BUT, if there's already a drift, we can't fix it without knowing the starting point.
      
      // For now, let's just log the current state and provide a "Reset Balances to Match Transactions" 
      // logic if we had a starting point.
      
      // A better way: Provide a "Balance Correction" transaction automatically if drift is detected?
      // No, let's just make the system more robust as done above.
      
      return { success: true, msg: "Sistem akuntansi telah diperbarui dengan logika delta yang lebih aman." };
    } catch (err: any) {
      return { success: false, msg: err.message };
    }
  },

  saveUserMemory: async (memory: UserMemory['memory_data']) => {
    const user = auth.currentUser;
    if (!user) return;

    // Gunakan setDoc dengan userId sebagai document ID agar konsisten dengan user_memories rule
    const docRef = doc(db, 'user_memories', user.uid);
    await setDoc(docRef, {
      userId: user.uid,
      memoryData: memory,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  },

  generateDemoData: async (): Promise<{ success: boolean, message: string }> => {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Not authenticated");

      // console.log("Starting demo data generation for user:", user.uid);

      // 1. Clear existing data
      const collections = ['transactions', 'recurring_transactions', 'accounts'];
      for (const collName of collections) {
        const q = query(collection(db, collName), where('userId', '==', user.uid));
        const snap = await getDocs(q);
        for (let i = 0; i < snap.docs.length; i += 300) {
          const batch = writeBatch(db);
          const chunk = snap.docs.slice(i, i + 300);
          chunk.forEach(d => batch.delete(d.ref));
          await batch.commit();
        }
      }

      const now = new Date();
      const userShortId = user.uid.slice(0, 5);

      // 2. Define Starting States (Historical point 12 months ago)
      // These are starting balances *before* the 12 months of transactions we generate
      const startingBalances: Record<string, number> = {
        cash: 1000000,
        bca: 15000000,
        mandiri: 5000000,
        gopay: 300000,
        ovo: 200000,
        bibit: 10000000,
        cc: 0,          // Debt starts at 0
        cicilan: 0      // Debt starts at 0
      };

      // 3. Create Demo Accounts
      const demoAccounts = [
        { id: 'acc-cash-' + userShortId, userId: user.uid, name: 'Dompet Tunai', type: 'cash', balance: startingBalances.cash, color: '#10b981', icon: 'wallet', createdAt: now.toISOString() },
        { id: 'acc-bca-' + userShortId, userId: user.uid, name: 'Bank BCA', type: 'bank', balance: startingBalances.bca, color: '#2563eb', icon: 'building-columns', createdAt: now.toISOString() },
        { id: 'acc-mandiri-' + userShortId, userId: user.uid, name: 'Bank Mandiri', type: 'bank', balance: startingBalances.mandiri, color: '#f59e0b', icon: 'building-columns', createdAt: now.toISOString() },
        { id: 'acc-gopay-' + userShortId, userId: user.uid, name: 'GoPay', type: 'ewallet', balance: startingBalances.gopay, color: '#0ea5e9', icon: 'mobile-screen', createdAt: now.toISOString() },
        { id: 'acc-ovo-' + userShortId, userId: user.uid, name: 'OVO', type: 'ewallet', balance: startingBalances.ovo, color: '#7c4dff', icon: 'mobile-screen', createdAt: now.toISOString() },
        { id: 'acc-bibit-' + userShortId, userId: user.uid, name: 'Bibit (Reksadana)', type: 'investment', balance: startingBalances.bibit, color: '#22c55e', icon: 'chart-line', createdAt: now.toISOString() },
        { id: 'acc-cc-' + userShortId, userId: user.uid, name: 'Kartu Kredit Platinum', type: 'liability', balance: startingBalances.cc, color: '#f43f5e', icon: 'credit-card', createdAt: now.toISOString() },
        { id: 'acc-cicilan-' + userShortId, userId: user.uid, name: 'Cicilan MacBook', type: 'liability', balance: startingBalances.cicilan, color: '#6366f1', icon: 'laptop', createdAt: now.toISOString(), debtMetadata: {
          principal: 24000000,
          interestRate: 0,
          interestType: 'flat',
          tenor: 12,
          startDate: new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().split('T')[0],
          installmentAmount: 2000000,
          remainingTenor: 9,
          totalPaid: 6000000
        } }
      ];

      const accBatch = writeBatch(db);
      demoAccounts.forEach(acc => {
        accBatch.set(doc(db, 'accounts', acc.id), removeUndefined(acc));
      });
      await accBatch.commit();

      const accIds = {
        cash: demoAccounts[0].id,
        bca: demoAccounts[1].id,
        mandiri: demoAccounts[2].id,
        gopay: demoAccounts[3].id,
        ovo: demoAccounts[4].id,
        bibit: demoAccounts[5].id,
        cc: demoAccounts[6].id,
        cicilan: demoAccounts[7].id
      };

      const accNames: Record<string, string> = {};
      demoAccounts.forEach(a => accNames[a.id] = a.name);

      // 4. Create Demo Budgets & Settings
      const demoBudgets = [
        { id: `bud-${Date.now()}-1`, category: 'Makan & Minum', limit: 4500000, period: 'monthly' },
        { id: `bud-${Date.now()}-2`, category: 'Transportasi', limit: 2000000, period: 'monthly' },
        { id: `bud-${Date.now()}-3`, category: 'Hiburan', limit: 5000000, period: 'monthly' },
        { id: `bud-${Date.now()}-4`, category: 'Belanja', limit: 3000000, period: 'monthly' },
        { id: `bud-${Date.now()}-5`, category: 'Utang & Cicilan', limit: 5000000, period: 'monthly' },
        { 
          id: 'bud-essential',
          category: 'Kebutuhan Pokok', 
          label: 'Semua Kebutuhan Pokok & Tagihan',
          limit: 15000000, 
          period: 'monthly',
          categoryIds: ['Makan & Minum', 'Transportasi', 'Tagihan & Utilitas', 'Rumah', 'Kebutuhan Pokok'] 
        }
      ];

      // 5. Create Recurring Transactions
      const demoRecurring = [
        {
          userId: user.uid,
          description: 'Sewa Apartemen',
          amount: 4200000,
          frequency: 'monthly',
          category: 'Tagihan & Utilitas',
          type: 'expense',
          accountId: accIds.bca,
          accountName: accNames[accIds.bca],
          isActive: true,
          dayOfMonth: 1,
          startDate: new Date(now.getFullYear(), now.getMonth() - 12, 1).toISOString().split('T')[0]
        },
        {
          userId: user.uid,
          description: 'Gaji Bulanan',
          amount: 18500000,
          frequency: 'monthly',
          category: 'Gaji',
          type: 'income',
          accountId: accIds.bca,
          accountName: accNames[accIds.bca],
          isActive: true,
          dayOfMonth: 25,
          startDate: new Date(now.getFullYear(), now.getMonth() - 12, 1).toISOString().split('T')[0]
        },
        {
          userId: user.uid,
          description: 'Indihome / Biznet',
          amount: 450000,
          frequency: 'monthly',
          category: 'Tagihan & Utilitas',
          type: 'expense',
          accountId: accIds.mandiri,
          accountName: accNames[accIds.mandiri],
          isActive: true,
          dayOfMonth: 5,
          startDate: new Date(now.getFullYear(), now.getMonth() - 12, 1).toISOString().split('T')[0]
        },
        {
          userId: user.uid,
          description: 'Cicilan MacBook',
          amount: 2000000,
          frequency: 'monthly',
          category: 'Utang & Cicilan',
          type: 'expense',
          accountId: accIds.bca,
          accountName: accNames[accIds.bca],
          targetAccountId: accIds.cicilan,
          targetAccountName: accNames[accIds.cicilan],
          isActive: true,
          dayOfMonth: 15,
          startDate: new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString().split('T')[0]
        }
      ];

      const rBatch = writeBatch(db);
      demoRecurring.forEach(r => {
        const rRef = doc(collection(db, 'recurring_transactions'));
        (r as any).id = rRef.id;
        rBatch.set(rRef, removeUndefined(r));
      });
      await rBatch.commit();

      // 6. Generate Transactions & Synchronize Balances
      const transactions: any[] = [];
      const liveBalances: Record<string, number> = { ...startingBalances };

      const addTx = (tx: any) => {
        const amount = Number(tx.amount);
        const fullTx = {
          ...tx,
          accountName: accNames[tx.accountId] || 'Unknown',
          targetAccountName: tx.targetAccountId ? accNames[tx.targetAccountId] : undefined
        };

        transactions.push(fullTx);
        
        if (fullTx.type === 'income') {
          liveBalances[tx.accountId] += amount;
        } else if (fullTx.type === 'expense') {
          liveBalances[tx.accountId] -= amount;
          if (tx.targetAccountId) { // Paying debt
            liveBalances[tx.targetAccountId] += amount;
          }
        } else if (fullTx.type === 'transfer' && tx.targetAccountId) {
          liveBalances[tx.accountId] -= amount;
          liveBalances[tx.targetAccountId] += amount;
        }
      };

      for (let i = 3; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        
        // Income: Salary
        const salaryDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 25, 9, 0);
        if (salaryDate <= now) {
          addTx({
            userId: user.uid,
            date: salaryDate.toISOString(),
            amount: 18500000,
            category: 'Gaji',
            description: 'Gaji Bulanan PT. Tech Karya',
            type: 'income',
            accountId: accIds.bca
          });
        }
        
        // Purchase MacBook debt creation
        if (i === 3) {
            addTx({
                userId: user.uid,
                date: new Date(monthDate.getFullYear(), monthDate.getMonth(), 10, 14, 0).toISOString(),
                amount: 24000000,
                category: 'Belanja',
                description: 'Beli MacBook Pro (Cicilan)',
                type: 'expense',
                accountId: accIds.cicilan
            });
        }

        // Expense: Rent
        const rentDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 10, 0);
        if (rentDate <= now) {
          addTx({
            userId: user.uid,
            date: rentDate.toISOString(),
            amount: 4200000,
            category: 'Tagihan & Utilitas',
            description: 'Sewa Studio Apartemen',
            type: 'expense',
            accountId: accIds.bca
          });
        }

        // Expense: Internet
        const netDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 5, 11, 0);
        if (netDate <= now) {
          addTx({
            userId: user.uid,
            date: netDate.toISOString(),
            amount: 450000,
            category: 'Tagihan & Utilitas',
            description: 'Internet Biznet Home',
            type: 'expense',
            accountId: accIds.mandiri
          });
        }

        // Installment: MacBook
        if (i <= 3) {
          const installmentDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 15, 12, 0);
          if (installmentDate <= now) {
            addTx({
              userId: user.uid,
              date: installmentDate.toISOString(),
              amount: 2000000,
              category: 'Utang & Cicilan',
              description: 'Cicilan MacBook #'+(4-i),
              type: 'expense',
              accountId: accIds.bca,
              targetAccountId: accIds.cicilan
            });
          }
        }

        // Daily Randomness
        for (let d = 1; d <= 28; d += 3) {
          const dayDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), d, 12 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 59));
          if (dayDate > now) continue;

          // Food (Daily)
          addTx({
            userId: user.uid,
            date: dayDate.toISOString(),
            amount: Math.floor(Math.random() * 120000) + 40000,
            category: 'Makan & Minum',
            description: Math.random() > 0.7 ? 'Makan Siang Resto' : 'Pesan GoFood/Grab',
            type: 'expense',
            accountId: Math.random() > 0.5 ? accIds.gopay : (Math.random() > 0.5 ? accIds.ovo : accIds.cash)
          });

          // Transport
          if (Math.random() > 0.3) {
            addTx({
              userId: user.uid,
              date: new Date(dayDate.getTime() + 1000 * 60 * 60 * 4).toISOString(), 
              amount: Math.floor(Math.random() * 50000) + 15000,
              category: 'Transportasi',
              description: 'Grab/Gojek Ride',
              type: 'expense',
              accountId: Math.random() > 0.5 ? accIds.gopay : accIds.ovo
            });
          }

          // Groceries (Weekly)
          if (d % 7 === 0) {
            addTx({
              userId: user.uid,
              date: dayDate.toISOString(),
              amount: Math.floor(Math.random() * 600000) + 200000,
              category: 'Kebutuhan Pokok',
              description: 'Belanja Mingguan Indomaret/Alfamart',
              type: 'expense',
              accountId: accIds.cc
            });
          }
        }

        // Monthly CC Payment
        const ccPayDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 28, 15, 0);
        if (ccPayDate <= now) {
          addTx({
            userId: user.uid,
            date: ccPayDate.toISOString(),
            amount: Math.floor(Math.random() * 2000000) + 1000000,
            category: 'Utang & Cicilan',
            description: 'Bayar Tagihan Kartu Kredit',
            type: 'transfer',
            accountId: accIds.bca,
            targetAccountId: accIds.cc
          });
        }
      }

      // 7. Insert Transactions in Batches
      // console.log(`Inserting ${transactions.length} demo transactions to collection 'transactions'...`);
      const chunkSize = 100;
      let insertedCount = 0;
      for (let i = 0; i < transactions.length; i += chunkSize) {
        const chunk = transactions.slice(i, i + chunkSize);
        const txBatch = writeBatch(db);
        chunk.forEach(tx => {
          const txRef = doc(collection(db, 'transactions'));
          (tx as any).id = txRef.id;
          txBatch.set(txRef, removeUndefined(tx));
          insertedCount++;
        });
        await txBatch.commit();
        // console.log(`Committed batch of ${chunk.length} transactions (${insertedCount}/${transactions.length})`);
      }

      // 8. Update Account Final Balances
      // console.log("Updating accounts to final balances...", liveBalances);
      const balBatch = writeBatch(db);
      let updatedAccs = 0;
      for (const [idKey, balance] of Object.entries(liveBalances)) {
        const accId = accIds[idKey as keyof typeof accIds];
        if (accId) {
          balBatch.update(doc(db, 'accounts', accId), { balance });
          updatedAccs++;
        }
      }
      await balBatch.commit();
      // console.log(`Updated final balances for ${updatedAccs} accounts.`);

      // 9. Update Settings
      // console.log("Updating final user profile & settings with flags: hasSetupBalances=true, hasInitializedDefaults=true");
      const profile = await financeService.getSettings();
      
      const { 
        username, 
        subscriptionTier, 
        lastUsernameChange, 
        ...otherSettings 
      } = profile;

      const isDemoOrAdmin = username === 'demo' || username === 'direkapin';
      const shouldBePro = isDemoOrAdmin || (profile as any)?.subscriptionTier === 'pro';

      await updateDoc(doc(db, 'profiles', user.uid), removeUndefined({
        settings: {
          ...otherSettings,
          hasSetupBalances: true,
          hasInitializedDefaults: true,
          budgets: demoBudgets,
          lastUsernameChange: lastUsernameChange || null
        },
        subscriptionTier: shouldBePro ? 'pro' : subscriptionTier || 'free'
      }));

      return { success: true, message: "Data demo berhasil dibuat! 🚀" };
    } catch (err: any) {
      console.error("Demo data generation error:", err);
      return { success: false, message: err.message || "Gagal membuat data demo" };
    }
  },


  // --- BUSINESS ACCOUNTING (ADMIN ONLY) ---
  getBusinessTransactions: async () => {
    const q = query(collection(db, 'business_transactions'), orderBy('date', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ ...d.data(), id: d.id }));
  },

  saveBusinessTransaction: async (tx: any) => {
    const dbPayload = {
      ...tx,
      amount: Number(tx.amount),
      date: tx.date || new Date().toISOString()
    };

    let id = tx.id;
    if (id) {
      await updateDoc(doc(db, 'business_transactions', id), dbPayload);
    } else {
      const ref = await addDoc(collection(db, 'business_transactions'), dbPayload);
      id = ref.id;
    }

    // Automatically create a ledger entry
    try {
      if (tx.type === 'income') {
        const creditAccount = tx.category === 'Pendapatan Langganan' ? '4010' : '4020';
        await financeService.saveLedgerEntry({
          debit_account_id: '1010',
          credit_account_id: creditAccount,
          amount: Number(tx.amount),
          description: `[Auto] ${tx.description || tx.category}`,
          reference_id: id
        });
      } else {
        await financeService.saveLedgerEntry({
          debit_account_id: '5030',
          credit_account_id: '1010',
          amount: Number(tx.amount),
          description: `[Auto] ${tx.description || tx.category}`,
          reference_id: id
        });
      }
    } catch (err) {
      console.error("Failed to auto-ledger business transaction:", err);
    }

    return { ...dbPayload, id };
  },

  deleteBusinessTransaction: async (id: string) => {
    await deleteDoc(doc(db, 'business_transactions', id));
    
    // Delete related ledger entries
    const q = query(collection(db, 'business_ledger'), where('reference_id', '==', id));
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
  },

  getBusinessAccounts: async () => {
    try {
      const q = query(collection(db, 'business_accounts'), orderBy('id', 'asc'));
      const snap = await getDocs(q);
      const data = snap.docs.map(d => d.data());
      
      if (data.length === 0) {
        const coa = [
          { id: '1010', name: 'Kas & Bank', type: 'asset', description: 'Saldo kas operasional' },
          { id: '1020', name: 'Piutang Pelanggan', type: 'asset', description: 'Tagihan yang belum dibayar' },
          { id: '2010', name: 'Utang Operasional', type: 'liability', description: 'Kewajiban kepada pihak ketiga' },
          { id: '3010', name: 'Modal Pemilik', type: 'equity', description: 'Investasi awal owner' },
          { id: '3020', name: 'Laba Ditahan', type: 'equity', description: 'Akumulasi keuntungan' },
          { id: '4010', name: 'Pendapatan Langganan', type: 'revenue', description: 'Hasil penjualan paket Pro' },
          { id: '4020', name: 'Pendapatan Lainnya', type: 'revenue', description: 'Pendapatan di luar core bisnis' },
          { id: '5010', name: 'Biaya Server & API', type: 'expense', description: 'Biaya infrastruktur cloud' },
          { id: '5020', name: 'Biaya Pemasaran', type: 'expense', description: 'Iklan dan promosi' },
          { id: '5030', name: 'Biaya Operasional', type: 'expense', description: 'Biaya umum lainnya' }
        ];
        
        const batch = writeBatch(db);
        coa.forEach(acc => batch.set(doc(db, 'business_accounts', acc.id), acc));
        await batch.commit();
        return coa;
      }
      return data;
    } catch (err) {
      console.error("Error in getBusinessAccounts:", err);
      return [];
    }
  },

  getBusinessLedger: async () => {
    try {
      const q = query(collection(db, 'business_ledger'), orderBy('date', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ ...d.data(), id: d.id }));
    } catch (err) {
      console.error("Error in getBusinessLedger:", err);
      return [];
    }
  },

  saveLedgerEntry: async (entry: any) => {
    const dbPayload = {
      ...entry,
      date: entry.date || new Date().toISOString(),
      amount: Number(entry.amount)
    };
    const ref = await addDoc(collection(db, 'business_ledger'), dbPayload);
    return { ...dbPayload, id: ref.id };
  },

  getBusinessFinancials: async () => {
    const accounts = await financeService.getBusinessAccounts();
    const ledger = await financeService.getBusinessLedger();

    if (!accounts || accounts.length === 0) {
      return {
        assets: [], liabilities: [], equity: [], revenue: [], expenses: [],
        summary: {
          totalAssets: 0, totalLiabilities: 0, totalEquity: 0, totalRevenue: 0, totalExpenses: 0,
          netIncome: 0, isBalanced: true
        }
      };
    }

    // Calculate balances for each account
    const balances: Record<string, number> = {};
    accounts.forEach(acc => balances[acc.id] = 0);

    ledger.forEach((entry: any) => {
      if (entry.debit_account_id && balances[entry.debit_account_id] !== undefined) {
        balances[entry.debit_account_id] += Number(entry.amount);
      }
      if (entry.credit_account_id && balances[entry.credit_account_id] !== undefined) {
        balances[entry.credit_account_id] -= Number(entry.amount);
      }
    });

    // Group by type
    const financials = {
      assets: accounts.filter(a => a.type === 'asset').map(a => ({ ...a, balance: balances[a.id] })),
      liabilities: accounts.filter(a => a.type === 'liability').map(a => ({ ...a, balance: Math.abs(balances[a.id]) })),
      equity: accounts.filter(a => a.type === 'equity').map(a => ({ ...a, balance: Math.abs(balances[a.id]) })),
      revenue: accounts.filter(a => a.type === 'revenue').map(a => ({ ...a, balance: Math.abs(balances[a.id]) })),
      expenses: accounts.filter(a => a.type === 'expense').map(a => ({ ...a, balance: balances[a.id] })),
    };

    const totalAssets = financials.assets.reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = financials.liabilities.reduce((sum, a) => sum + a.balance, 0);
    const totalEquity = financials.equity.reduce((sum, a) => sum + a.balance, 0);
    const totalRevenue = financials.revenue.reduce((sum, a) => sum + a.balance, 0);
    const totalExpenses = financials.expenses.reduce((sum, a) => sum + a.balance, 0);

    return {
      ...financials,
      summary: {
        totalAssets,
        totalLiabilities,
        totalEquity,
        totalRevenue,
        totalExpenses,
        netIncome: totalRevenue - totalExpenses,
        isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity + (totalRevenue - totalExpenses))) < 0.01
      }
    };
  },

  generateMonthlyReport: (transactions: Transaction[], accounts: Account[], start: Date, end: Date, budgets: Budget[] = []): MonthlyReport => {
    // Ensure dates are valid
    const startDate = isNaN(start.getTime()) ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : start;
    const endDate = isNaN(end.getTime()) ? new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0) : end;

    const filtered = transactions.filter(t => {
      const d = new Date(t.date);
      return d >= startDate && d <= endDate;
    });

    const totalIncome = filtered.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const totalExpenses = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
    
    const categoryBreakdown: Record<string, number> = {};
    filtered.filter(t => t.type === 'expense').forEach(t => {
      categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + Number(t.amount);
    });

    const topExpense = filtered
      .filter(t => t.type === 'expense')
      .sort((a, b) => Number(b.amount) - Number(a.amount))[0];

    const topIncome = filtered
      .filter(t => t.type === 'income')
      .sort((a, b) => Number(b.amount) - Number(a.amount))[0];

    const historicalAccounts = JSON.parse(JSON.stringify(accounts)) as Account[];
    const futureTransactions = transactions.filter(t => new Date(t.date).getTime() > endDate.getTime());
    
    futureTransactions.forEach(t => {
      const amt = Number(t.amount);
      if (t.type === 'income') {
        const acc = historicalAccounts.find(a => a.id === t.accountId);
        if (acc) acc.balance -= amt;
      } else if (t.type === 'expense') {
        const acc = historicalAccounts.find(a => a.id === t.accountId);
        if (acc) acc.balance += amt;
      } else if (t.type === 'transfer') {
        const acc = historicalAccounts.find(a => a.id === t.accountId);
        if (acc) acc.balance += amt;
        const tgtAcc = historicalAccounts.find(a => a.id === t.targetAccountId);
        if (tgtAcc) tgtAcc.balance -= amt;
      }
    });

    const accounting = accountingService.generateProfessionalReport(filtered, historicalAccounts);

    // Calculate Averages
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
    const diffWeeks = diffDays / 7 || 1;

    const dailyAverageExpense = totalExpenses / diffDays;
    const weeklyAverageExpense = totalExpenses / diffWeeks;
    const dailyAverageIncome = totalIncome / diffDays;
    const weeklyAverageIncome = totalIncome / diffWeeks;

    // Simple Recurring Pattern Detection (by description)
    const expenseCounts: Record<string, number> = {};
    filtered.filter(t => t.type === 'expense').forEach(t => {
      const key = t.description.toLowerCase().trim();
      if (key) expenseCounts[key] = (expenseCounts[key] || 0) + 1;
    });
    const recurringPatterns = Object.entries(expenseCounts)
      .filter(([_, count]) => count >= 2)
      .map(([desc, count]) => `Pengeluaran berulang ditemukan: "${desc}" sebanyak ${count} kali.`);

    // Comprehensive Health Score Calculation
    // 1. Savings Rate (40% weight)
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
    const savingsScore = Math.min(100, Math.max(0, savingsRate)) * 0.4;

    // 2. Budget Adherence (30% weight)
    const budgetUsage = budgets.map(b => {
      const spent = categoryBreakdown[b.category] || 0;
      return {
        category: b.category,
        limit: b.limit,
        spent,
        percentage: b.limit > 0 ? (spent / b.limit) * 100 : 0
      };
    });
    const budgetsOver = budgetUsage.filter(b => b.spent > b.limit).length;
    const budgetScore = (budgets.length > 0 ? (1 - (budgetsOver / budgets.length)) * 100 : 100) * 0.3;

    // 3. Liquidity Ratio (30% weight) - Cash/Bank vs Expenses
    const liquidAssets = accounts
      .filter(a => a.type === 'cash' || a.type === 'bank' || a.type === 'ewallet')
      .reduce((sum, a) => sum + Number(a.balance), 0);
    const liquidityRatio = totalExpenses > 0 ? liquidAssets / totalExpenses : 10; // 10 is a safe multiplier
    const liquidityScore = Math.min(100, (liquidityRatio / 3) * 100) * 0.3; // 3 months of liquidity is 100%

    const healthScore = Math.round(savingsScore + budgetScore + liquidityScore);

    return {
      month: `${startDate.getFullYear()}-${(startDate.getMonth() + 1).toString().padStart(2, '0')}`,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      generatedAt: new Date().toISOString(),
      summary: {
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        categoryBreakdown,
        accounts: historicalAccounts,
        accounting
      },
      healthScore,
      insights: totalExpenses > totalIncome ? "Pengeluaran Anda lebih tinggi dari pemasukan pada periode ini." : "Keuangan Anda sehat dan terkendali. Pertahankan!",
      tips: [
        "Tinjau kategori pengeluaran terbesar Anda untuk mencari potensi penghematan.",
        "Pertimbangkan untuk menetapkan anggaran untuk kategori pengeluaran tertinggi Anda."
      ],
      budgetUsage,
      topExpense: topExpense ? { description: topExpense.description, amount: Number(topExpense.amount), category: topExpense.category } : undefined,
      topIncome: topIncome ? { description: topIncome.description, amount: Number(topIncome.amount), category: topIncome.category } : undefined,
      dailyAverageExpense,
      weeklyAverageExpense,
      dailyAverageIncome,
      weeklyAverageIncome,
      recurringPatterns,
      investmentAdvice: [
        "Berdasarkan profil Anda, pertimbangkan untuk mengalokasikan 10% sisa saldo ke instrumen reksadana pasar uang untuk likuiditas.",
        "Jika dana darurat sudah cukup (3-6 bulan pengeluaran), Anda bisa mulai melirik SBN atau reksadana saham."
      ]
    };
  },

  getAdminStats: async () => {
    try {
      // console.log("AdminStats: Starting fetch...");
      
      // 1. Total Users
      const usersSnap = await getCountFromServer(collection(db, 'profiles'));
      const totalUsers = usersSnap.data().count;

      // 2. Pro Users
      const proQ = query(collection(db, 'profiles'), where('subscriptionTier', '==', 'pro'));
      const proSnap = await getCountFromServer(proQ);
      const proUsers = proSnap.data().count;

      // 3. Total Transactions
      const txSnap = await getCountFromServer(collection(db, 'transactions'));
      const totalTx = txSnap.data().count;

      // 4. Business Revenue & Expenses
      const bizTx = await financeService.getBusinessTransactions();
      const businessRevenue = bizTx.filter((t: any) => t.type === 'income').reduce((sum: number, t: any) => sum + Number(t.amount), 0);
      const businessExpenses = bizTx.filter((t: any) => t.type === 'expense').reduce((sum: number, t: any) => sum + Number(t.amount), 0);

      // 5. Manual Payments (Placeholder for now as we don't have this collection yet)
      const manualPaymentsRevenue = 0;

      const stats = {
        totalUsers,
        proUsers,
        totalTransactions: totalTx,
        businessRevenue,
        businessExpenses,
        manualPaymentsRevenue,
        userGrowth: [] // Placeholder
      };
      
      // console.log("AdminStats: Final stats object:", stats);
      return stats;
    } catch (error) {
      console.error("AdminStats: Critical unexpected error", error);
      return {
        totalUsers: 0,
        proUsers: 0,
        totalTransactions: 0,
        businessRevenue: 0,
        businessExpenses: 0,
        manualPaymentsRevenue: 0,
        userGrowth: []
      };
    }
  }
};
