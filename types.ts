
export interface DebtMetadata {
  principal: number;
  interestRate: number; // annual percentage
  interestType: 'flat' | 'effective' | 'annuity';
  tenor: number; // in months
  startDate: string;
  nextDueDate?: string;
  installmentAmount: number;
  remainingTenor: number;
  totalPaid?: number;
}

export interface Account {
  id: string;
  user_id?: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'savings' | 'investment' | 'liability';
  balance: number;
  color?: string;
  debtMetadata?: DebtMetadata;
  coaCode?: string;
}

export interface Budget {
  id?: string;
  category: string; // Used as fallback/label if label is missing
  limit: number;
  categoryIds?: string[]; // List of category IDs included in this budget
  label?: string; // Custom display name
}

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense' | 'transfer';
  parentId?: string;
  icon?: string;
  coaCode?: string;
}

export interface RecurringTransaction {
  id: string;
  user_id?: string;
  description: string;
  amount: number;
  category: string;
  type: 'income' | 'expense' | 'transfer';
  accountId: string;
  accountName?: string;
  targetAccountId?: string;
  targetAccountName?: string;
  frequency: Frequency;
  startDate: string;
  endDate?: string; // Optional end date
  nextExecution: string;
  isActive: boolean;
  dayOfWeek?: number;
  dayOfMonth?: number;
  lastExecutedPeriod?: string; 
}

export interface Transaction {
  id: string;
  user_id?: string;
  date: string;
  amount: number;
  category: string;
  description: string;
  type: 'income' | 'expense' | 'transfer';
  accountId: string;
  accountName?: string;
  targetAccountId?: string;
  targetAccountName?: string;
  importStatus?: 'new' | 'duplicate' | 'ambiguous';
  matchReason?: string;
  recurringId?: string;
  lastModified?: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESET';
  entityType: 'TRANSACTION' | 'ACCOUNT' | 'BUDGET' | 'SYSTEM' | 'RECURRING_TRANSACTION';
  entityId: string;
  description: string;
  oldValue?: any;
  newValue?: any;
}

export interface MonthlyReport {
  id?: string;
  user_id?: string;
  month: string; 
  startDate?: string;
  endDate?: string;
  generatedAt: string;
  summary: FinanceSummary;
  healthScore: number;
  insights: string;
  tips: string[];
  budgetUsage: Array<{ category: string, limit: number, spent: number }>;
  topExpense?: { description: string, amount: number, category: string };
  topIncome?: { description: string, amount: number, category: string };
  dailyAverageExpense?: number;
  weeklyAverageExpense?: number;
  dailyAverageIncome?: number;
  weeklyAverageIncome?: number;
  recurringPatterns?: string[];
  investmentAdvice?: string[];
  isEnriching?: boolean;
}

export interface ChatMessage {
  id: string;
  user_id?: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachment?: string;
  isTyping?: boolean;
  isBackup?: boolean;
  showManualInput?: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface WidgetConfig {
  id: string;
  label: string;
  isVisible: boolean;
}

export type AppLanguage = 'id' | 'en';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  locale: string;
}

export interface AppSettings {
  user_id?: string;
  userName: string;
  username?: string; // New field
  phoneNumber?: string; // New field
  themeMode: ThemeMode;
  language: AppLanguage;
  currency: CurrencyConfig;
  spreadsheetId: string | null;
  googleAccessToken: string | null;
  lastSync: string | null;
  lastMonthlyClosing: string | null;
  userEmail: string | null;
  profileImage?: string;
  hasSetupBalances: boolean;
  hasInitializedDefaults?: boolean;
  budgets: Budget[];
  categories: Category[];
  dashboardWidgets: WidgetConfig[];
  // Legacy backup settings
  backupProvider: string | null;
  backupApiUrl: string | null;
  backupApiKey: string | null;
  backupModel: string | null;
  useBackupAsPrimary: boolean;
  
  // Waterfall API Settings
  geminiApiKey?: string | null;
  geminiModel?: string | null;
  groqApiKey?: string | null;
  groqModel?: string | null;
  openRouterApiKey?: string | null;
  openRouterModel?: string | null;
  cohereApiKey?: string | null;
  cohereModel?: string | null;
  budgetResetDay: number; 
  hideHelpButton?: boolean;
  accentColor?: string;
  themeId?: string;
  fontFamily?: 'sans' | 'serif' | 'mono' | 'playful' | 'inter' | 'jakarta' | 'outfit';
  iconTheme?: string;
  subscriptionTier: 'free' | 'pro';
  subscriptionStatus: 'active' | 'expired' | 'none';
  trialEndDate?: string;
  aiUsageCount: number;
  isAdmin?: boolean;
  ocrUsageCount: number;
  liveUsageCount: number;
  lastUsageReset?: string;
  lastUsernameChange?: string;
  subscriptionExpiry?: string;
  manualPaymentStatus?: 'none' | 'waiting_for_payment' | 'pending_verification' | 'approved' | 'rejected';
  manualPaymentAmount?: number;
  manualPaymentPlan?: 'monthly' | 'yearly';
  manualPaymentDate?: string;
  closedPeriods?: Record<string, boolean>;
  debtMetadataMap?: Record<string, DebtMetadata>;
  telegramChatId?: string | null;
  telegramUsername?: string | null;
  telegramFirstName?: string | null;
  hasResetData?: boolean;
  referralCode?: string;
  hasRedeemedTrial?: boolean;
  totalReferrals?: number;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  categoryBreakdown: Record<string, number>;
  accounts: Account[];
  accounting?: ProfessionalAccounting;
}

export interface ProfessionalAccounting {
  balanceSheet: BalanceSheet;
  cashFlow: CashFlowStatement;
  incomeStatement: IncomeStatement;
  metrics: FinancialMetrics;
}

export interface BalanceSheet {
  assets: {
    current: Array<{ name: string, balance: number }>; // Cash, Bank, E-wallet
    investment: Array<{ name: string, balance: number }>;
    total: number;
  };
  liabilities: {
    current: Array<{ name: string, balance: number }>;
    total: number;
  };
  equity: number; // Assets - Liabilities
}

export interface CashFlowStatement {
  operating: number; // Regular income - Regular expenses
  investing: number; // Investment related transactions
  financing: number; // Debt related transactions
  netCashFlow: number;
}

export interface IncomeStatement {
  revenue: number;
  expenses: number;
  grossProfit: number;
  operatingExpenses: number;
  netIncome: number;
}

export interface FinancialMetrics {
  savingsRate: number;
  debtToIncomeRatio: number;
  liquidityRatio: number; // Current Assets / Monthly Expenses
  burnRate: number; // Monthly Expenses
  runway: number; // Months of survival with current liquidity
}

export interface UserMemory {
  user_id?: string;
  memory_data: {
    personality: string;
    habits: string[];
    preferences: Record<string, any>;
    last_insights: string[];
    important_notes?: string[];
  };
  updated_at?: string;
}

export enum AppMode {
  Chat = 'chat',
  Dashboard = 'dashboard',
  LiveVoice = 'live_voice',
  Settings = 'settings'
}

/** API keys for a single tier (free or paid) */
export interface TierApiKeys {
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey?: string;
  groqModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  cohereApiKey?: string;
  cohereModel?: string;
}

/** Admin-managed API configuration stored in Firestore app_config/api_keys */
export interface AdminApiConfig {
  free: TierApiKeys;
  paid: TierApiKeys;
  updatedAt: string;
  updatedBy: string;
}
