
import { Transaction, Account, Budget, WidgetConfig, RecurringTransaction, AuditLog, Category } from '../types';
import { financeService } from '../services/financeService';
import { accountingService } from '../services/accountingService';
import { googleSheetsService } from '../services/googleSheetsService';
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid, Legend, BarChart, Bar, LineChart, Line } from 'recharts';
import * as React from 'react';
const { useMemo, useState, useEffect } = React;

interface DashboardProps {
  transactions: Transaction[];
  accounts: Account[];
  budgets: Budget[];
  recurringTransactions: RecurringTransaction[];
  categories: any[];
  widgets: WidgetConfig[];
  budgetResetDay: number;
  t: any;
  formatCurrency: (val: number) => string;
  onSync: () => void;
  onUpdateTransaction: (t: Transaction) => Promise<Transaction>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onUpdateWidgets: (widgets: WidgetConfig[]) => void;
  onManualTransaction?: (t: Omit<Transaction, 'id' | 'date'> & { date?: string }) => void;
  onOpenSettings?: (tab?: 'profile' | 'budget' | 'recurring' | 'categories' | 'system') => void;
  onOpenSettingsAny?: (tab: string) => void;
  onGenerateReport?: (period?: { start: Date, end: Date }) => void;
  isSyncing?: boolean;
  iconPrefix: string;
  themeId?: string;
  accentColorProp?: string;
  subscriptionTier?: 'free' | 'pro';
  filterOverrides?: any;
  onClearOverrides?: () => void;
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

const FinancialDashboard: React.FC<DashboardProps> = ({ 
  transactions, 
  accounts, 
  budgets, 
  recurringTransactions,
  categories, 
  widgets,
  budgetResetDay,
  t,
  formatCurrency,
  onSync, 
  onUpdateTransaction, 
  onDeleteTransaction,
  onUpdateWidgets,
  onManualTransaction,
  onOpenSettings,
  onGenerateReport,
  isSyncing,
  iconPrefix,
  themeId,
  accentColorProp,
  subscriptionTier,
  filterOverrides,
  onClearOverrides
}) => {
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [secondaryColor, setSecondaryColor] = useState('#fbbf24');
  useEffect(() => {
    const updateColors = () => {
      const root = document.documentElement;
      const accent = getComputedStyle(root).getPropertyValue('--color-accent').trim();
      const secondary = getComputedStyle(root).getPropertyValue('--color-secondary').trim();
      if (accent) setAccentColor(accent);
      if (secondary) setSecondaryColor(secondary);
    };

    updateColors();
    
    // Listen for theme changes via props
  }, [transactions, accounts, themeId, accentColorProp]); // Re-run when data or theme changes

  const COLORS = useMemo(() => [accentColor, secondaryColor, '#fb7185', '#10b981', '#8b5cf6', '#06b6d4', '#475569', '#ec4899'], [accentColor, secondaryColor]);
  const [showFilters, setShowFilters] = useState(false);
  const [dashboardPeriod, setDashboardPeriod] = useState<{
    mode: 'all' | 'cycle' | 'custom';
    month: number;
    year: number;
    startDate: string;
    endDate: string;
  }>(() => {
    const today = new Date();
    let month = today.getMonth();
    let year = today.getFullYear();
    
    if (budgetResetDay > 1 && today.getDate() >= budgetResetDay) {
      month++;
      if (month > 11) {
        month = 0;
        year++;
      }
    }
    
    return {
      mode: 'cycle',
      month,
      year,
      startDate: '',
      endDate: ''
    };
  });

  // Sync cycle to current month if budgetResetDay has passed
  useEffect(() => {
    const today = new Date();
    let month = today.getMonth();
    let year = today.getFullYear();

    if (budgetResetDay > 1 && today.getDate() >= budgetResetDay) {
      month++;
      if (month > 11) {
        month = 0;
        year++;
      }
    }

    setDashboardPeriod(prev => {
      if (prev.month === month && prev.year === year) return prev;
      
      const isRecent = Math.abs(prev.month - today.getMonth()) <= 1 && prev.year === today.getFullYear();
      const isYearBoundary = (prev.month === 11 && today.getMonth() === 0) || (prev.month === 0 && today.getMonth() === 11);
      
      if (prev.mode === 'cycle' && (isRecent || isYearBoundary)) {
        return { ...prev, month, year };
      }
      return prev;
    });
  }, [budgetResetDay]);
  const [isCustomizeMode, setIsCustomizeMode] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [filters, setFilters] = useState({ 
    category: 'All', 
    type: 'All',
    search: '',
    minAmount: '',
    maxAmount: '',
    accountId: 'All'
  });
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [draftTransaction, setDraftTransaction] = useState<Omit<Transaction, 'id' | 'date'> & { date?: string } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedAssetGroup, setSelectedAssetGroup] = useState<string | null>(null);
  const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null);
  const [selectedDebtHistory, setSelectedDebtHistory] = useState<string | null>(null);
  const [selectedDebtDetails, setSelectedDebtDetails] = useState<string | null>(null);
  const [expandedAssetCategory, setExpandedAssetCategory] = useState<string | null>(null);
  const [reconciliationResult, setReconciliationResult] = useState<any>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  const [showHelp, setShowHelp] = useState<string | null>(null);
  const [showLedger, setShowLedger] = useState(false);
  const [selectedAccountForHistory, setSelectedAccountForHistory] = useState<Account | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<Date>(new Date());

  useEffect(() => {
    if (!isSyncing) {
      setLastSyncTime(new Date());
    }
  }, [isSyncing]);

  const handleReconcileAll = async () => {
    setIsReconciling(true);
    try {
      const results = [];
      for (const acc of accounts) {
        const res = await financeService.reconcileAccount(acc.id);
        if (!res.isMatch) {
          results.push({ accountName: acc.name, ...res });
        }
      }
      setReconciliationResult(results);
      if (results.length === 0) {
        alert(t.language === 'en' ? 'All accounts are perfectly reconciled!' : 'Semua saldo akun sudah sesuai dengan riwayat transaksi!');
      } else {
        alert(t.language === 'en' 
          ? `Found Discrepancies in ${results.length} accounts. Please review the Ledger Footer for details.` 
          : `Ditemukan ketidaksesuaian pada ${results.length} akun. Silakan cek catatan di bagian bawah Buku Besar.`);
      }
    } catch (err) {
      console.error('Reconciliation error:', err);
    } finally {
      setIsReconciling(false);
    }
  };

  const WIDGET_HELP = useMemo(() => ({
    summary: {
      title: t.dashboard.net_worth,
      desc: t.settings.widget_info.net_worth
    },
    accounting: {
      title: t.dashboard.accounting_pro,
      desc: t.settings.widget_info.net_worth // Fallback or specific if needed
    },
    networth_trend: {
      title: t.dashboard.networth_trend,
      desc: t.settings.widget_info.networth_trend
    },
    accounts: {
      title: t.dashboard.asset_allocation,
      desc: t.settings.widget_info.asset_allocation
    },
    budgets: {
      title: t.dashboard.budgets,
      desc: t.settings.widget_info.budgets
    },
    recurring: {
      title: t.dashboard.recurring_transactions,
      desc: t.settings.widget_info.recurring
    },
    charts: {
      title: t.dashboard.charts,
      desc: t.settings.widget_info.charts
    },
    history: {
      title: t.dashboard.history,
      desc: t.language === 'en' ? 'Recent transaction history. You can edit or delete transactions here.' : 'Riwayat transaksi terbaru. Anda bisa mengedit atau menghapus transaksi di sini.'
    },
    audit: {
      title: t.dashboard.audit_log,
      desc: t.settings.widget_info.audit
    }
  }), [t]);

  const InfoButton = ({ id }: { id: string }) => (
    <button 
      onClick={(e) => { e.stopPropagation(); setShowHelp(id); }}
      className="ml-2 text-theme-text/30 hover:text-accent transition-colors"
    >
      <i className={`${iconPrefix} fa-circle-info text-xs`}></i>
    </button>
  );

  const cycle = useMemo(() => {
    if (dashboardPeriod.mode === 'all') {
      return { start: new Date(0), end: new Date(2100, 0, 1) };
    }
    
    if (dashboardPeriod.mode === 'custom') {
      const start = dashboardPeriod.startDate ? new Date(dashboardPeriod.startDate) : new Date(0);
      const end = dashboardPeriod.endDate ? new Date(dashboardPeriod.endDate) : new Date(2100, 0, 1);
      if (dashboardPeriod.endDate) end.setHours(23, 59, 59, 999);
      return { start, end };
    }

    // Default: Cycle Mode
    const { month, year } = dashboardPeriod;
    let start, end;
    if (budgetResetDay === 1) {
      start = new Date(year, month, 1);
      end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    } else {
      start = new Date(year, month - 1, budgetResetDay);
      end = new Date(year, month, budgetResetDay - 1, 23, 59, 59, 999);
    }
    return { start, end };
  }, [budgetResetDay, dashboardPeriod]);

  const currentPeriodLabel = useMemo(() => {
    if (dashboardPeriod.mode === 'all') {
      return t.language === 'en' ? 'Lifetime Balance' : 'Saldo Seumur Hidup';
    }
    if (dashboardPeriod.mode === 'custom') {
      const s = cycle.start.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short' });
      const e = cycle.end.getFullYear() > 2099 ? '...' : cycle.end.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${s} - ${e}`;
    }
    return cycle.end.toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long', year: 'numeric' });
  }, [cycle, dashboardPeriod.mode, t.language]);

  const currentPeriod = useMemo(() => {
    return `${cycle.end.getFullYear()}-${(cycle.end.getMonth() + 1).toString().padStart(2, '0')}`;
  }, [cycle.end]);

  useEffect(() => {
    if (!isSyncing) {
      financeService.getAuditLogs().then(logs => {
        // console.log("Dashboard fetched logs:", logs.length);
        setAuditLogs(logs);
      });
    }
  }, [transactions, accounts, isSyncing]);

  // Ensure logs are fetched on mount specifically
  useEffect(() => {
    financeService.getAuditLogs().then(setAuditLogs);
  }, []);

  useEffect(() => {
    if (filterOverrides) {
      setFilters(prev => ({
        ...prev,
        ...filterOverrides
      }));
      setShowFilters(true);
      // We don't clear it here, App.tsx handles it if needed, 
      // but usually we want to keep it until user manually clears.
    }
  }, [filterOverrides]);

  const isAnyFilterActive = useMemo(() => {
    return filters.category !== 'All' || 
           filters.type !== 'All' || 
           filters.search !== '' || 
           filters.minAmount !== '' || 
           filters.maxAmount !== '' ||
           filters.accountId !== 'All' ||
           dashboardPeriod.mode !== 'cycle' ||
           dashboardPeriod.month !== new Date().getMonth() ||
           dashboardPeriod.year !== new Date().getFullYear();
  }, [filters, dashboardPeriod]);

  const filteredTransactions = useMemo(() => {
    if (!transactions) return [];
    const start = cycle.start.getTime();
    const end = cycle.end.getTime();

    const filtered = transactions.filter(t => {
      const tDate = new Date(t.date).getTime();
      
      const matchDate = tDate >= start && tDate <= end;
      const matchCat = filters.category === 'All' || t.category === filters.category;
      const matchType = filters.type === 'All' || t.type === filters.type;
      const matchSearch = filters.search === '' || t.description.toLowerCase().includes(filters.search.toLowerCase());
      const matchAccount = filters.accountId === 'All' || t.accountId === filters.accountId || t.targetAccountId === filters.accountId;
      const amount = Number(t.amount);
      const min = filters.minAmount !== '' ? parseFloat(filters.minAmount) : 0;
      const max = filters.maxAmount !== '' ? parseFloat(filters.maxAmount) : Infinity;
      return matchDate && matchCat && matchType && matchSearch && (amount >= min && amount <= max) && matchAccount;
    });
    
    return filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, filters, cycle]);

  const cycleTransactions = useMemo(() => {
    if (!transactions) return [];
    return transactions.filter(t => {
      const d = new Date(t.date).getTime();
      return d >= cycle.start.getTime() && d <= cycle.end.getTime();
    });
  }, [transactions, cycle]);

  const [chartTimeframe, setChartTimeframe] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [activityFilter, setActivityFilter] = useState<'all' | 'income' | 'expense'>('all');

  const reconstructedAccounts = useMemo(() => {
    if (!accounts || !transactions) return accounts;
    const today = new Date();
    const referenceDate = cycle.end < today ? cycle.end : today;
    
    // If reference is very close to now, just use current accounts
    if (Math.abs(referenceDate.getTime() - today.getTime()) < 60000) return accounts;

    const balances: Record<string, number> = {};
    accounts.forEach(a => balances[a.id] = Number(a.balance) || 0);

    const sortedTrans = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    for (const t of sortedTrans) {
      if (new Date(t.date) <= referenceDate) break;
      if (t.type === 'income') balances[t.accountId] -= Number(t.amount);
      else if (t.type === 'expense') balances[t.accountId] += Number(t.amount);
      else if (t.type === 'transfer') {
        balances[t.accountId] += Number(t.amount);
        if (t.targetAccountId) balances[t.targetAccountId] -= Number(t.amount);
      }
    }

    return accounts.map(a => ({ ...a, balance: balances[a.id] }));
  }, [accounts, transactions, cycle]);

  const financialHealth = useMemo(() => {
    const accs = reconstructedAccounts || [];
    const assets = accs.filter(a => a.type !== 'liability').reduce((s, a) => s + (Number(a.balance) || 0), 0);
    const debts = accs.filter(a => a.type === 'liability').reduce((s, a) => s + Math.abs(Number(a.balance) || 0), 0);
    const netWorth = assets - debts;
    const summary = financeService.getSummary(filteredTransactions || [], accs);
    const cycleSum = isAnyFilterActive ? summary : financeService.getSummary(cycleTransactions || [], accs);
    const savingsRate = cycleSum.totalIncome > 0 ? ((cycleSum.totalIncome - cycleSum.totalExpenses) / cycleSum.totalIncome) * 100 : 0;
    return { assets, debts, netWorth, summary, cycleSum, savingsRate };
  }, [filteredTransactions, cycleTransactions, reconstructedAccounts, isAnyFilterActive]);

  const trendData = useMemo(() => {
    if (!transactions || !accounts) return [];
    const data = [];
    const today = new Date();
    
    // If viewing a past cycle, reference point is the end of that cycle
    const referenceDate = cycle.end < today ? cycle.end : today;
    
    // Calculate net worth at the reference point
    let baseNetWorth = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    const sortedTrans = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    if (referenceDate < today) {
      // Go back from current balance to balance at referenceDate
      for (const t of sortedTrans) {
        const tDate = new Date(t.date);
        if (tDate <= referenceDate) break;
        if (t.type === 'income') baseNetWorth -= (Number(t.amount) || 0);
        else if (t.type === 'expense') baseNetWorth += (Number(t.amount) || 0);
      }
    }

    let rollingNetWorth = baseNetWorth;
    let transIndex = 0;
    
    // Find where to start in sortedTrans (transactions at or before referenceDate)
    while (transIndex < sortedTrans.length && new Date(sortedTrans[transIndex].date) > referenceDate) {
      transIndex++;
    }

    for (let i = 0; i < 6; i++) {
      const targetMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      const monthLabel = targetMonth.toLocaleDateString('id-ID', { month: 'short' });
      const currentMonthStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1, 0, 0, 0);
      
      while (transIndex < sortedTrans.length) {
        const t = sortedTrans[transIndex];
        const tDate = new Date(t.date);
        if (tDate < currentMonthStart) break;
        
        if (t.type === 'income') rollingNetWorth -= (Number(t.amount) || 0);
        else if (t.type === 'expense') rollingNetWorth += (Number(t.amount) || 0);
        transIndex++;
      }
      data.unshift({ month: monthLabel, networth: rollingNetWorth });
    }
    
    const displayLabel = referenceDate.getTime() < today.getTime() - 1000 * 60 * 60 // Allow small buffer
      ? referenceDate.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short' }) 
      : (t.language === 'en' ? 'Today' : 'Hari Ini');
      
    data.push({ month: displayLabel, networth: baseNetWorth });
    return data;
  }, [transactions, accounts, t.language, cycle]);

  const activityAverages = useMemo(() => {
    const expenses = filteredTransactions.filter(t => t.type === 'expense');
    if (expenses.length === 0) return { daily: 0, weekly: 0, monthly: 0 };

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    
    const ninetyDaysAgo = new Date(now);
    ninetyDaysAgo.setDate(now.getDate() - 90);

    const sixMonthsAgo = new Date(now);
    sixMonthsAgo.setMonth(now.getMonth() - 6);

    const last30DaysExpenses = expenses.filter(t => new Date(t.date) >= thirtyDaysAgo);
    const last90DaysExpenses = expenses.filter(t => new Date(t.date) >= ninetyDaysAgo);
    const last180DaysExpenses = expenses.filter(t => new Date(t.date) >= sixMonthsAgo);

    const dailyAvg = last30DaysExpenses.reduce((s, t) => s + Number(t.amount), 0) / 30;
    const weeklyAvg = last90DaysExpenses.reduce((s, t) => s + Number(t.amount), 0) / (90 / 7);
    const monthlyAvg = last180DaysExpenses.reduce((s, t) => s + Number(t.amount), 0) / 6;

    return {
      daily: dailyAvg,
      weekly: weeklyAvg,
      monthly: monthlyAvg
    };
  }, [filteredTransactions]);

  const activityData = useMemo(() => {
    const data: Record<string, { date: string, income: number, expense: number, label: string }> = {};
    const now = new Date();
    
    if (chartTimeframe === 'daily') {
      // Generate last 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { weekday: 'short', day: 'numeric' });
        data[dateStr] = { date: dateStr, income: 0, expense: 0, label };
      }

      filteredTransactions.forEach(tr => {
        const dateStr = new Date(tr.date).toISOString().split('T')[0];
        if (data[dateStr]) {
          if (tr.type === 'income') data[dateStr].income += Number(tr.amount);
          else if (tr.type === 'expense') data[dateStr].expense += Number(tr.amount);
        }
      });
    } else if (chartTimeframe === 'weekly') {
      // Last 4 weeks
      for (let i = 3; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - (i * 7));
        // Get start of week (Monday)
        const day = d.getDay() || 7;
        if (day !== 1) d.setHours(-24 * (day - 1));
        const dateStr = d.toISOString().split('T')[0];
        const label = t.language === 'en' ? `Week ${4-i}` : `Minggu ${4-i}`;
        data[dateStr] = { date: dateStr, income: 0, expense: 0, label };
      }

      filteredTransactions.forEach(tr => {
        const trDate = new Date(tr.date);
        Object.keys(data).forEach(weekStartStr => {
          const weekStart = new Date(weekStartStr);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekEnd.getDate() + 7);
          if (trDate >= weekStart && trDate < weekEnd) {
            if (tr.type === 'income') data[weekStartStr].income += Number(tr.amount);
            else if (tr.type === 'expense') data[weekStartStr].expense += Number(tr.amount);
          }
        });
      });
    } else if (chartTimeframe === 'monthly') {
      // Last 6 months
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'short' });
        data[dateStr] = { date: dateStr, income: 0, expense: 0, label };
      }

      filteredTransactions.forEach(tr => {
        const d = new Date(tr.date);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (data[dateStr]) {
          if (tr.type === 'income') data[dateStr].income += Number(tr.amount);
          else if (tr.type === 'expense') data[dateStr].expense += Number(tr.amount);
        }
      });
    } else if (chartTimeframe === 'yearly') {
      // Last 3 years
      for (let i = 2; i >= 0; i--) {
        const year = now.getFullYear() - i;
        const dateStr = year.toString();
        data[dateStr] = { date: dateStr, income: 0, expense: 0, label: dateStr };
      }

      filteredTransactions.forEach(tr => {
        const year = new Date(tr.date).getFullYear().toString();
        if (data[year]) {
          if (tr.type === 'income') data[year].income += Number(tr.amount);
          else if (tr.type === 'expense') data[year].expense += Number(tr.amount);
        }
      });
    }

    return Object.values(data).map(d => ({
      ...d,
      income: activityFilter === 'expense' ? 0 : d.income,
      expense: activityFilter === 'income' ? 0 : d.expense
    }));
  }, [filteredTransactions, chartTimeframe, activityFilter, t.language]);

  const pieData = useMemo(() => {
    if (!financialHealth?.summary?.categoryBreakdown) return [];
    const rawData = Object.entries(financialHealth.summary.categoryBreakdown)
      .filter(([_, value]) => (Number(value) || 0) > 0)
      .map(([name, value]) => ({ name, value: Number(value) || 0 }))
      .sort((a, b) => b.value - a.value);

    if (rawData.length <= 10) return rawData;

    const total = rawData.reduce((sum, item) => sum + item.value, 0);
    const threshold = total * 0.03; // 3% threshold

    const topItems = rawData.filter(item => item.value >= threshold).slice(0, 8);
    const otherItems = rawData.filter(item => !topItems.includes(item));
    
    if (otherItems.length === 0) return topItems;

    const othersValue = otherItems.reduce((sum, item) => sum + item.value, 0);
    return [
      ...topItems,
      { name: t.language === 'en' ? 'Others' : 'Lainnya', value: othersValue }
    ];
  }, [financialHealth.summary.categoryBreakdown, t.language]);

  const allocationData = useMemo(() => {
    if (!reconstructedAccounts) return [];
    const groups: Record<string, number> = {};
    reconstructedAccounts.forEach(a => {
      const label = a.type === 'savings' || a.type === 'investment' ? (t.language === 'en' ? 'Future Assets' : 'Aset Masa Depan') : a.type === 'liability' ? (t.language === 'en' ? 'Liabilities' : 'Hutang') : (t.language === 'en' ? 'Operational Funds' : 'Dana Operasional');
      groups[label] = (groups[label] || 0) + Math.abs(Number(a.balance) || 0);
    });
    return Object.entries(groups).map(([name, value]) => ({ name, value: Number(value) || 0 }));
  }, [reconstructedAccounts, t.language]);

  const categoryTransactions = useMemo(() => {
    if (!selectedCategory || !filteredTransactions) return [];
    return filteredTransactions.filter(t => t.category === selectedCategory).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [filteredTransactions, selectedCategory]);

  const assetGroupAccounts = useMemo(() => {
    if (!selectedAssetGroup || !accounts) return [];
    return accounts.filter(a => {
      const label = a.type === 'savings' || a.type === 'investment' ? (t.language === 'en' ? 'Future Assets' : 'Aset Masa Depan') : a.type === 'liability' ? (t.language === 'en' ? 'Liabilities' : 'Hutang') : (t.language === 'en' ? 'Operational Funds' : 'Dana Operasional');
      return label === selectedAssetGroup;
    });
  }, [accounts, selectedAssetGroup, t.language]);

  const budgetTransactions = useMemo(() => {
    if (!selectedBudget || !cycleTransactions || !categories) return [];
    
    return cycleTransactions.filter(t => {
      if (selectedBudget.categoryIds && selectedBudget.categoryIds.length > 0) {
        const targetCategoryNames = selectedBudget.categoryIds.map(id => {
          const cat = categories.find(c => c.id === id);
          return cat?.name.toLowerCase();
        }).filter(Boolean) as string[];
        return targetCategoryNames.includes(t.category.toLowerCase());
      } else {
        const categoryObj = categories.find(c => c.name.toLowerCase() === selectedBudget.category.toLowerCase());
        if (categoryObj) {
          const relatedCategoryNames = [
            categoryObj.name.toLowerCase(),
            ...categories.filter(c => c.parentId === categoryObj.id).map(c => c.name.toLowerCase())
          ];
          return relatedCategoryNames.includes(t.category.toLowerCase());
        } else {
          return t.category.toLowerCase() === selectedBudget.category.toLowerCase();
        }
      }
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [cycleTransactions, selectedBudget, categories]);

  const formatDateTimeInput = (isoString: string) => {
    const d = new Date(isoString);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleExecuteRecurring = async (id: string) => {
    setIsProcessing(true);
    try {
      await financeService.executeRecurringTransaction(id, currentPeriod);
      onSync();
    } catch (err) {
      alert((t.language === 'en' ? 'Failed to record recurring transaction: ' : 'Gagal mencatat transaksi rutin: ') + err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draftTransaction) return;
    if (draftTransaction.type === 'transfer' && draftTransaction.accountId === draftTransaction.targetAccountId) {
      alert(t.language === 'en' ? "Source and target accounts must be different for transfers." : "Akun sumber dan tujuan harus berbeda untuk transfer.");
      return;
    }
    if (!onManualTransaction) return;
    setIsProcessing(true);
    try {
      await onManualTransaction(draftTransaction);
      setDraftTransaction(null);
      onSync();
    } catch (e: any) {
      alert(t.language === 'en' ? "Failed to save data. " + e.message : "Gagal menyimpan data. " + e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTransaction) return;
    if (editingTransaction.type === 'transfer' && editingTransaction.accountId === editingTransaction.targetAccountId) {
      alert(t.language === 'en' ? "Source and target accounts must be different for transfers." : "Akun sumber dan tujuan harus berbeda untuk transfer.");
      return;
    }
    setIsProcessing(true);
    try {
      await onUpdateTransaction(editingTransaction);
      setEditingTransaction(null);
      onSync();
    } catch (err) {
      alert(t.language === 'en' ? 'Failed to update transaction.' : 'Gagal memperbarui transaksi.');
    } finally {
      setIsProcessing(false);
    }
  };

  const moveWidget = (idx: number, direction: 'up' | 'down') => {
    const newWidgets = [...widgets];
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= newWidgets.length) return;
    [newWidgets[idx], newWidgets[targetIdx]] = [newWidgets[targetIdx], newWidgets[idx]];
    onUpdateWidgets(newWidgets);
  };

  const toggleWidgetVisibility = (id: string) => {
    onUpdateWidgets(widgets.map(w => w.id === id ? { ...w, isVisible: !w.isVisible } : w));
  };

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-theme-card border-2 border-dashed border-theme-border/20 rounded-[40px] my-8">
      <div className="w-24 h-24 bg-accent/10 rounded-full flex items-center justify-center mb-6 border-2 border-accent/20 shadow-theme-sm">
        <i className={`${iconPrefix} fa-chart-line-down text-4xl text-accent/40`}></i>
      </div>
      <h3 className="text-2xl font-black uppercase tracking-tight text-theme-text mb-2">
        {t.language === 'en' ? "Your Dashboard is Quiet..." : "Dashboard Kamu Masih Sepi..."}
      </h3>
      <p className="text-theme-text/60 font-medium max-w-md mb-8">
        {t.language === 'en' 
          ? "Start by recording your first transaction. AI will automatically generate insights and charts for you!" 
          : "Mulai dengan mencatat transaksi pertamamu. AI akan otomatis membuatkan insight dan grafik untukmu!"}
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <button 
          onClick={() => onOpenSettings?.('accounts' as any)}
          className="px-6 py-3 bg-theme-card border-2 border-theme-border shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all font-black uppercase tracking-widest text-xs"
        >
          <i className={`${iconPrefix} fa-wallet mr-2`}></i> {t.language === 'en' ? "Setup Accounts" : "Atur Akun"}
        </button>
        <button 
          onClick={() => {
            // Switch to chat mode
            const chatBtn = document.querySelector('[data-mode="chat"]') as HTMLButtonElement;
            if (chatBtn) chatBtn.click();
          }}
          className="px-6 py-3 bg-accent text-accent-text border-2 border-theme-border shadow-theme-sm hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all font-black uppercase tracking-widest text-xs"
        >
          <i className={`${iconPrefix} fa-comment-dots mr-2`}></i> {t.language === 'en' ? "Chat with AI" : "Chat dengan AI"}
        </button>
      </div>
    </div>
  );

  const renderWidgetContent = (id: string) => {
    const { netWorth, summary, savingsRate } = financialHealth;
    const accData = summary.accounting;
    switch (id) {
      case 'summary':
        return (
          <div className="bg-accent border-2 border-theme-border p-5 sm:p-8 md:p-10 rounded-[40px] shadow-theme md:shadow-theme-lg text-accent-text relative overflow-hidden">
            <div className="absolute -top-4 -right-4 opacity-10 rotate-12"><i className={`${iconPrefix} fa-gem text-6xl md:text-8xl`}></i></div>
            <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-theme-secondary/20 rounded-full blur-3xl"></div>
            <p className="text-[9px] md:text-[10px] font-black uppercase tracking-[2px] md:tracking-[3px] opacity-70">
              {t.dashboard.net_worth}
              <span className="ml-2 px-2 py-0.5 bg-accent-text/10 rounded-full text-[8px] tracking-tight">{currentPeriodLabel}</span>
              <InfoButton id="summary" />
            </p>
            <p className="text-2xl sm:text-3xl md:text-5xl font-black mt-1 tracking-tighter font-mono truncate">{formatCurrency(netWorth)}</p>
            <div className="mt-6 md:mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                <div className="bg-theme-card p-4 md:p-6 rounded-2xl border-2 border-theme-border shadow-theme text-theme-text">
                  <span className="text-[8px] md:text-[9px] font-black uppercase block opacity-70 flex items-center">{t.dashboard.savings_rate} <InfoButton id="summary" /></span>
                  <p className="text-base md:text-2xl font-black font-mono">{savingsRate.toFixed(1)}%</p>
                  <div className="h-1.5 bg-black/30 rounded-full mt-2 overflow-hidden">
                    <div className={`h-full ${savingsRate >= 20 ? 'bg-emerald-400' : 'bg-theme-secondary'}`} style={{ width: `${Math.min(Math.max(0, savingsRate), 100)}%` }}></div>
                  </div>
                </div>
                <div className="bg-theme-secondary p-4 md:p-6 rounded-2xl border-2 border-theme-border shadow-theme text-theme-secondary-text">
                  <span className="text-[8px] md:text-[9px] font-black uppercase block opacity-70 flex items-center">{t.dashboard.liabilities} <InfoButton id="summary" /></span>
                  <p className="text-base md:text-2xl font-black font-mono opacity-80 truncate">{accData?.balanceSheet.liabilities.total < 0 ? '' : '-'}{formatCurrency(Math.abs(accData?.balanceSheet.liabilities.total || 0))}</p>
                </div>
            </div>
          </div>
        );
      case 'accounting':
        if (!accData) return null;
        return (
          <div className="relative">
            {subscriptionTier === 'free' && (
              <div className="absolute inset-0 z-20 bg-theme-bg/60 backdrop-blur-[2px] rounded-[32px] flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-theme-border/20">
                <div className="w-16 h-16 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center text-accent shadow-theme mb-4">
                  <i className={`${iconPrefix} fa-lock text-2xl`}></i>
                </div>
                <h4 className="text-sm font-black uppercase tracking-tight text-theme-text mb-2">{t.dashboard.accounting_pro}</h4>
                <p className="text-[10px] font-bold text-theme-text/50 max-w-[200px] mb-4 leading-relaxed">
                  {t.language === 'en' ? 'Professional accounting reports are only available for Pro users.' : 'Laporan akuntansi profesional hanya tersedia untuk pengguna Pro.'}
                </p>
                <button 
                  onClick={() => onGenerateReport?.()} // This is a placeholder, usually we'd open pricing
                  className="px-6 py-2 bg-retro-yellow text-retro-black border-2 border-retro-black rounded-xl text-[10px] font-black uppercase shadow-theme active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
                >
                  Upgrade to Pro
                </button>
              </div>
            )}
            <div className={`space-y-6 ${subscriptionTier === 'free' ? 'opacity-20 pointer-events-none' : ''}`}>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-theme-text border-2 border-theme-border flex items-center justify-center text-white shadow-theme-xs">
                  <i className={`${iconPrefix} fa-file-invoice-dollar text-lg`}></i>
                </div>
                <h3 className="text-lg font-black uppercase tracking-tight text-theme-text flex items-center">
                  {t.dashboard.accounting_pro}
                  <InfoButton id="accounting" />
                </h3>
              </div>
              <button 
                onClick={() => setShowLedger(true)}
                className="text-[10px] font-black uppercase tracking-widest text-accent hover:text-accent/80 transition-colors flex items-center gap-2 bg-theme-bg px-4 py-2 rounded-xl border border-theme-border/10 shadow-theme-xs"
              >
                <i className={`${iconPrefix} fa-book`}></i>
                {t.language === 'en' ? 'Virtual Ledger' : 'Buku Besar'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Balance Sheet */}
              <div className="bg-theme-card border-2 border-theme-border rounded-[32px] p-6 shadow-theme space-y-4">
                <div className="flex justify-between items-center border-b-2 border-theme-border pb-3">
                  <h4 className="text-[10px] font-black uppercase text-theme-text/60 tracking-widest">{t.dashboard.balance_sheet}</h4>
                  <i className={`${iconPrefix} fa-scale-balanced text-accent`}></i>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <p className="text-[8px] font-black uppercase text-emerald-600">{t.dashboard.assets}</p>
                      <span className="text-[7px] font-mono text-theme-text/30">1xxx</span>
                    </div>
                    <div className="space-y-1 pl-2 border-l-2 border-emerald-100">
                      <div className="flex justify-between text-[10px] font-bold text-theme-text">
                        <span>{t.language === 'en' ? 'Current' : 'Lancar'}</span>
                        <span>{formatCurrency(accData.balanceSheet.assets.current.reduce((s,a) => s+a.balance, 0))}</span>
                      </div>
                      <div className="flex justify-between text-[10px] font-bold text-theme-text">
                        <span>{t.common.investment}</span>
                        <span>{formatCurrency(accData.balanceSheet.assets.investment.reduce((s,a) => s+a.balance, 0))}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <p className="text-[8px] font-black uppercase text-rose-600">{t.dashboard.liabilities_label}</p>
                      <span className="text-[7px] font-mono text-theme-text/30">2xxx</span>
                    </div>
                    <div className="space-y-1 pl-2 border-l-2 border-rose-100">
                      <div className="flex justify-between text-[10px] font-bold text-theme-text">
                        <span>{t.common.liability}</span>
                        <span>{formatCurrency(accData.balanceSheet.liabilities.total)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-theme-border flex justify-between items-center">
                    <div className="flex flex-col">
                      <p className="text-[10px] font-black uppercase text-theme-text">{t.dashboard.equity_label}</p>
                      <span className="text-[7px] font-mono text-theme-text/30">3xxx</span>
                    </div>
                    <p className="text-xs font-black font-mono text-accent">{formatCurrency(accData.balanceSheet.equity)}</p>
                  </div>
                </div>
              </div>

              {/* Income Statement */}
              <div className="bg-theme-card border-2 border-theme-border rounded-[32px] p-6 shadow-theme space-y-4">
                <div className="flex justify-between items-center border-b-2 border-theme-border pb-3">
                  <h4 className="text-[10px] font-black uppercase text-theme-text/60 tracking-widest">{t.dashboard.income_statement}</h4>
                  <i className={`${iconPrefix} fa-file-invoice text-accent`}></i>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between text-[10px] font-bold text-theme-text">
                    <div className="flex flex-col">
                      <span>{t.dashboard.revenue}</span>
                      <span className="text-[7px] font-mono text-theme-text/30">4xxx</span>
                    </div>
                    <span className="text-emerald-600">{formatCurrency(accData.incomeStatement.revenue)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-theme-text">
                    <div className="flex flex-col">
                      <span>{t.dashboard.operating_expenses}</span>
                      <span className="text-[7px] font-mono text-theme-text/30">5xxx</span>
                    </div>
                    <span className="text-rose-600">({formatCurrency(accData.incomeStatement.operatingExpenses)})</span>
                  </div>
                  <div className="pt-2 border-t border-theme-border flex justify-between items-center">
                    <p className="text-[10px] font-black uppercase text-theme-text">{t.dashboard.net_income}</p>
                    <p className={`text-xs font-black font-mono ${accData.incomeStatement.netIncome >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(accData.incomeStatement.netIncome)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Cash Flow */}
              <div className="bg-theme-card border-2 border-theme-border rounded-[32px] p-6 shadow-theme space-y-4">
                <div className="flex justify-between items-center border-b-2 border-theme-border pb-3">
                  <h4 className="text-[10px] font-black uppercase text-theme-text/60 tracking-widest">{t.dashboard.cash_flow}</h4>
                  <i className={`${iconPrefix} fa-money-bill-transfer text-accent`}></i>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between text-[10px] font-bold text-theme-text">
                    <span>{t.dashboard.operating_cf}</span>
                    <span className={accData.cashFlow.operating >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                      {accData.cashFlow.operating >= 0 ? '+' : ''}{formatCurrency(accData.cashFlow.operating)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-theme-text">
                    <span>{t.dashboard.investing_cf}</span>
                    <span className={accData.cashFlow.investing >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                      {accData.cashFlow.investing >= 0 ? '+' : ''}{formatCurrency(accData.cashFlow.investing)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-theme-text">
                    <span>{t.dashboard.financing_cf}</span>
                    <span className={accData.cashFlow.financing >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                      {accData.cashFlow.financing >= 0 ? '+' : ''}{formatCurrency(accData.cashFlow.financing)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-theme-border flex justify-between items-center">
                    <p className="text-[10px] font-black uppercase text-theme-text">{t.dashboard.net_cf}</p>
                    <p className={`text-xs font-black font-mono ${accData.cashFlow.netCashFlow >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(accData.cashFlow.netCashFlow)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Metrics */}
              <div className="bg-theme-card border-2 border-theme-border rounded-[32px] p-6 shadow-theme space-y-4">
                <div className="flex justify-between items-center border-b-2 border-theme-border pb-3">
                  <h4 className="text-[10px] font-black uppercase text-theme-text/60 tracking-widest">{t.dashboard.metrics_health}</h4>
                  <i className={`${iconPrefix} fa-chart-simple text-accent`}></i>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-theme-bg rounded-2xl border border-theme-border/10">
                    <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.dashboard.liquidity_ratio}</p>
                    <p className="text-xs font-black font-mono text-theme-text">{accData.metrics.liquidityRatio.toFixed(1)}x</p>
                  </div>
                  <div className="p-3 bg-theme-bg rounded-2xl border border-theme-border/10">
                    <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.dashboard.debt_income_ratio}</p>
                    <p className="text-xs font-black font-mono text-theme-text">{accData.metrics.debtToIncomeRatio.toFixed(1)}%</p>
                  </div>
                  <div className="p-3 bg-theme-bg rounded-2xl border border-theme-border/10">
                    <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.dashboard.burn_rate}</p>
                    <p className="text-xs font-black font-mono text-rose-500">{formatCurrency(accData.metrics.burnRate)}</p>
                  </div>
                  <div className="p-3 bg-theme-bg rounded-2xl border border-theme-border/10">
                    <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.dashboard.runway}</p>
                    <p className="text-xs font-black font-mono text-emerald-500">{accData.metrics.runway.toFixed(1)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    case 'networth_trend':
        return (
          <div className="p-4 sm:p-5 md:p-6 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme-sm space-y-4 overflow-hidden relative">
            <h3 className="text-[10px] md:text-xs font-black uppercase tracking-widest relative z-10 text-theme-text">
              {t.dashboard.networth_trend}
              <InfoButton id="networth_trend" />
            </h3>
            <div className="h-40 sm:h-48 w-full relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="colorNW" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={accentColor} stopOpacity={0.8}/>
                      <stop offset="95%" stopColor={accentColor} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" hide />
                  <YAxis hide domain={['auto', 'auto']} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} contentStyle={{ borderRadius: '12px', border: '2px solid var(--color-border)', fontWeight: 'bold', backgroundColor: 'var(--color-card-bg)', color: 'var(--color-text)' }} />
                  <Area type="monotone" dataKey="networth" stroke="var(--color-border)" strokeWidth={3} fillOpacity={1} fill="url(#colorNW)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between text-[10px] font-black uppercase text-theme-text/40"><span>{trendData[0]?.month}</span><span>{trendData[trendData.length - 1]?.month}</span></div>
          </div>
        );
      case 'accounts':
        const accGroups: any = {
          bank: { id: 'bank', label: t.common.bank, icon: 'fa-building-columns', color: 'text-blue-500', bg: 'bg-blue-500/10', items: [], total: 0 },
          ewallet: { id: 'ewallet', label: t.common.ewallet, icon: 'fa-mobile-retro', color: 'text-cyan-500', bg: 'bg-cyan-500/10', items: [], total: 0 },
          cash: { id: 'cash', label: t.common.cash, icon: 'fa-wallet', color: 'text-amber-500', bg: 'bg-amber-500/10', items: [], total: 0 },
          savings: { id: 'savings', label: t.common.savings, icon: 'fa-piggy-bank', color: 'text-emerald-500', bg: 'bg-emerald-500/10', items: [], total: 0 },
          investment: { id: 'investment', label: t.common.investment, icon: 'fa-chart-line', color: 'text-indigo-500', bg: 'bg-indigo-500/10', items: [], total: 0 },
          liability: { id: 'liability', label: t.common.liability, icon: 'fa-hand-holding-dollar', color: 'text-rose-500', bg: 'bg-rose-500/10', items: [], total: 0 }
        };
        accounts.forEach(acc => { 
          if (accGroups[acc.type]) { 
            accGroups[acc.type].items.push(acc); 
            accGroups[acc.type].total += (acc.type === 'liability') ? Math.abs(Number(acc.balance)) : Number(acc.balance); 
          } 
        });
        return (
          <div className="space-y-6">
            <h3 className="text-xs font-black text-theme-text/40 uppercase tracking-widest ml-1">
              {t.language === 'en' ? 'Asset Allocation' : 'Alokasi Aset'}
              <InfoButton id="accounts" />
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.values(accGroups).filter((g:any) => g.items.length > 0).map((group:any) => {
                const isExpanded = expandedAssetCategory === group.id;
                return (
                  <div key={group.id} className="space-y-2">
                    <button 
                      onClick={() => setExpandedAssetCategory(isExpanded ? null : group.id)}
                      className={`w-full flex justify-between items-center p-4 rounded-2xl border-2 border-theme-border transition-all shadow-theme-sm hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 ${isExpanded ? 'bg-theme-secondary text-theme-secondary-text' : 'bg-theme-card text-theme-text'}`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 border-theme-border shadow-theme-xs ${isExpanded ? 'bg-theme-card text-accent' : group.bg + ' ' + group.color}`}>
                          <i className={`${iconPrefix} ${group.icon}`}></i>
                        </div>
                        <div className="text-left">
                          <p className={`text-[10px] font-black uppercase tracking-widest ${isExpanded ? 'text-theme-secondary-text opacity-70' : group.color}`}>{group.label}</p>
                          <p className="text-xs font-black font-mono">{formatCurrency(group.total)}</p>
                        </div>
                      </div>
                      <i className={`${iconPrefix} fa-chevron-down transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}></i>
                    </button>
                    
                    {isExpanded && (
                      <div className="grid grid-cols-1 gap-2 pl-4 animate-in slide-in-from-top-2 duration-200">
                        {group.items.map((acc:Account) => (
                          <div 
                            key={acc.id} 
                            onClick={() => setSelectedAccountForHistory(acc)}
                            className="p-3 rounded-2xl flex justify-between items-center bg-theme-secondary/10 border border-theme-border/10 cursor-pointer hover:bg-theme-secondary/20 transition-colors group/acc"
                          >
                            <span className="text-[10px] font-bold text-theme-text/60 uppercase truncate pr-2 group-hover/acc:text-accent transition-colors">{acc.name}</span>
                            <span className={`text-[10px] font-black font-mono shrink-0 ${acc.type === 'liability' ? 'text-rose-500' : 'text-accent'} ${acc.type !== 'liability' && acc.balance < 0 ? 'text-rose-500' : ''}`}>
                              {acc.type === 'liability' ? formatCurrency(Math.abs(acc.balance)) : formatCurrency(acc.balance)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      case 'liabilities_details':
        const liabilityAccounts = accounts.filter(a => a.type === 'liability');
        return (
          <div className="p-4 sm:p-6 md:p-8 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme space-y-6 overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none -rotate-12"><i className={`${iconPrefix} fa-hand-holding-dollar text-7xl text-theme-text`}></i></div>
            <div className="flex justify-between items-center relative z-10">
              <h3 className="text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                {t.language === 'en' ? 'Debt & Installments' : 'Hutang & Cicilan'}
                <InfoButton id="liabilities_details" />
              </h3>
              <div className="text-[8px] font-black uppercase bg-rose-50 text-rose-600 px-2 py-1 rounded-md border border-rose-200">
                {t.language === 'en' ? 'TOTAL DEBT: ' : 'TOTAL HUTANG: '}{formatCurrency(accData?.balanceSheet.liabilities.total || 0)}
              </div>
            </div>
            
            <div className="grid grid-cols-1 gap-4 relative z-10">
              {liabilityAccounts.length > 0 ? liabilityAccounts.map(acc => {
                const meta = acc.debtMetadata;
                if (!meta) {
                  return (
                    <div key={acc.id} className="p-4 bg-theme-bg border-2 border-theme-border rounded-2xl flex justify-between items-center">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center border-2 border-theme-border shadow-theme-xs">
                          <i className={`${iconPrefix} fa-hand-holding-dollar`}></i>
                        </div>
                        <div>
                          <p className="text-xs font-black uppercase text-theme-text">{acc.name}</p>
                          <p className="text-[8px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Simple Liability' : 'Hutang Sederhana'}</p>
                        </div>
                      </div>
                      <div className="text-right flex items-center space-x-3">
                        <p className="text-xs font-black font-mono text-rose-500">{formatCurrency(Math.abs(acc.balance))}</p>
                        <button 
                          onClick={() => handleQuickPay(acc)}
                          className="px-3 py-1.5 bg-rose-500 text-white rounded-lg text-[8px] font-black uppercase shadow-theme-xs active:translate-y-0.5 transition-all flex items-center space-x-1"
                        >
                          <i className={`${iconPrefix} fa-bolt`}></i>
                          <span>{t.language === 'en' ? 'Pay' : 'Bayar'}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                // Calculate progress
                const totalDebt = meta.principal;
                const remaining = Math.abs(acc.balance);
                const paid = Math.max(0, totalDebt - remaining);
                const progress = Math.min(100, (paid / totalDebt) * 100);

                return (
                  <div key={acc.id} className="p-5 bg-theme-bg border-2 border-theme-border rounded-2xl space-y-4 shadow-theme-sm">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center border-2 border-theme-border shadow-theme-xs">
                          <i className={`${iconPrefix} fa-credit-card`}></i>
                        </div>
                        <div>
                          <p className="text-xs font-black uppercase text-theme-text">{acc.name}</p>
                          <p className="text-[8px] font-black text-theme-text/40 uppercase">
                            {meta.interestRate}% {meta.interestType} • {meta.tenor} {t.language === 'en' ? 'Months' : 'Bulan'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-rose-500 font-mono">{formatCurrency(remaining)}</p>
                        <p className="text-[7px] font-black text-theme-text/30 uppercase">{t.language === 'en' ? 'Remaining' : 'Sisa Hutang'}</p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[8px] font-black uppercase text-theme-text/60">
                        <span>{t.language === 'en' ? 'Payoff Progress' : 'Progres Pelunasan'}</span>
                        <span>{progress.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 bg-theme-text/5 rounded-full overflow-hidden border border-theme-border/20">
                        <div className="h-full bg-rose-500 transition-all duration-1000" style={{ width: `${progress}%` }}></div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-2 border-t border-theme-border/10">
                      <div>
                        <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Installment' : 'Cicilan'}</p>
                        <p className="text-[9px] font-black text-theme-text">{formatCurrency(meta.installmentAmount)}</p>
                      </div>
                      <div>
                        <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Remaining' : 'Sisa'}</p>
                        <p className="text-[9px] font-black text-theme-text">{meta.remainingTenor} {t.language === 'en' ? 'mo' : 'bln'}</p>
                      </div>
                      <div className="flex flex-col items-center">
                        <button 
                          onClick={() => setSelectedDebtDetails(selectedDebtDetails === acc.id ? null : acc.id)}
                          className={`text-[8px] font-black uppercase flex items-center space-x-1 transition-all ${selectedDebtDetails === acc.id ? 'text-accent' : 'text-theme-text/40 hover:text-accent'}`}
                        >
                          <i className={`${iconPrefix} fa-circle-info`}></i>
                          <span>{t.language === 'en' ? 'Info' : 'Info'}</span>
                        </button>
                        <button 
                          onClick={() => setSelectedDebtHistory(selectedDebtHistory === acc.id ? null : acc.id)}
                          className={`text-[8px] font-black uppercase flex items-center space-x-1 mt-1 transition-all ${selectedDebtHistory === acc.id ? 'text-accent' : 'text-theme-text/40 hover:text-accent'}`}
                        >
                          <i className={`${iconPrefix} fa-history`}></i>
                          <span>{t.language === 'en' ? 'History' : 'Riwayat'}</span>
                        </button>
                      </div>
                      <div className="flex flex-col items-end justify-center">
                        <button 
                          onClick={() => handleQuickPay(acc)}
                          className="px-2 py-1.5 bg-rose-500 text-white rounded-lg text-[8px] font-black uppercase shadow-theme-xs active:translate-y-0.5 transition-all flex items-center space-x-1"
                        >
                          <i className={`${iconPrefix} fa-bolt`}></i>
                          <span>{t.language === 'en' ? 'Pay' : 'Bayar'}</span>
                        </button>
                      </div>
                    </div>

                    {selectedDebtDetails === acc.id && (
                      <div className="pt-4 border-t border-theme-border/10 grid grid-cols-2 gap-4 animate-in slide-in-from-top-2">
                        <div className="space-y-1">
                          <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Start Date' : 'Tanggal Mulai'}</p>
                          <p className="text-[9px] font-black text-theme-text">{meta.startDate ? new Date(meta.startDate).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Total Paid' : 'Total Terbayar'}</p>
                          <p className="text-[9px] font-black text-emerald-600">{formatCurrency(meta.totalPaid || 0)}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Interest' : 'Bunga'}</p>
                          <p className="text-[9px] font-black text-theme-text">{meta.interestRate}% {meta.interestType}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[7px] font-black text-theme-text/40 uppercase">{t.language === 'en' ? 'Next Due' : 'Jatuh Tempo'}</p>
                          <p className="text-[9px] font-black text-rose-500">{meta.nextDueDate ? new Date(meta.nextDueDate).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short' }) : '-'}</p>
                        </div>
                      </div>
                    )}

                    {selectedDebtHistory === acc.id && (
                      <div className="pt-4 border-t border-theme-border/10 space-y-2 animate-in slide-in-from-top-2">
                        <p className="text-[8px] font-black uppercase text-theme-text/40">{t.language === 'en' ? 'Payment History' : 'Riwayat Pembayaran'}</p>
                        <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                          {filteredTransactions.filter(t_item => t_item.accountId === acc.id || t_item.targetAccountId === acc.id).slice(0, 10).map(pay => (
                            <div key={pay.id} className="flex justify-between items-center p-2 bg-theme-bg/50 rounded-xl border border-theme-border/10">
                              <div>
                                <p className="text-[9px] font-black text-theme-text truncate max-w-[120px]">{pay.description}</p>
                                <p className="text-[7px] font-bold text-theme-text/40">{new Date(pay.date).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                              </div>
                              <p className={`text-[9px] font-black font-mono ${pay.type === 'income' ? 'text-emerald-600' : 'text-rose-500'}`}>
                                {pay.type === 'income' ? '+' : '-'}{formatCurrency(pay.amount)}
                              </p>
                            </div>
                          ))}
                          {filteredTransactions.filter(t_item => t_item.accountId === acc.id || t_item.targetAccountId === acc.id).length === 0 && (
                            <p className="text-[8px] font-bold text-theme-text/30 italic text-center py-2">{t.language === 'en' ? 'No payments recorded' : 'Belum ada pembayaran'}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }) : (
                <div className="text-center py-10 border-2 border-dashed border-theme-border/20 rounded-2xl">
                  <i className={`${iconPrefix} fa-smile text-theme-text/10 text-4xl mb-3`}></i>
                  <p className="text-[10px] font-black text-theme-text/30 uppercase italic">{t.language === 'en' ? 'No active debts found' : 'Tidak ada hutang aktif'}</p>
                </div>
              )}
            </div>
          </div>
        );
      case 'recurring':
        return (
          <div className="p-4 sm:p-6 md:p-8 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme space-y-4 overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none rotate-12"><i className={`${iconPrefix} fa-clock-rotate-left text-7xl text-theme-text`}></i></div>
            <div className="flex justify-between items-center relative z-10">
              <h3 className="text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                {t.language === 'en' ? 'Recurring Transactions This Period' : 'Transaksi Rutin Periode Ini'}
                <InfoButton id="recurring" />
              </h3>
              <div className="text-[8px] font-black uppercase bg-emerald-50 text-emerald-600 px-2 py-1 rounded-md border border-emerald-200">{currentPeriodLabel}</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative z-10">
              {recurringTransactions.filter(r => r.isActive).length > 0 ? recurringTransactions.filter(r => r.isActive).map(r => {
                const isDone = r.lastExecutedPeriod === currentPeriod;
                return (
                  <div key={r.id} className={`p-4 border-2 border-theme-border rounded-2xl flex justify-between items-center group transition-colors ${isDone ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-theme-bg'}`}>
                    <div className="flex items-center space-x-3 truncate">
                       <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 border-theme-border shadow-theme-xs shrink-0 ${isDone ? 'bg-emerald-500 text-white' : r.type === 'transfer' ? 'bg-theme-secondary text-theme-secondary-text' : 'bg-theme-card text-accent'}`}>
                          <i className={`${iconPrefix} ${isDone ? 'fa-check' : r.type === 'transfer' ? 'fa-right-left' : 'fa-clock'}`}></i>
                       </div>
                       <div className="truncate">
                         <p className={`text-xs font-black uppercase truncate ${isDone ? 'text-emerald-700' : 'text-theme-text'}`}>{r.description}</p>
                         <p className="text-[8px] font-black text-theme-text/40 uppercase">{r.frequency} • {formatCurrency(r.amount)}</p>
                       </div>
                    </div>
                    {isDone ? (<span className="text-[7px] font-black uppercase text-emerald-600 shrink-0">{t.language === 'en' ? 'Paid' : 'Terbayar'}</span>) : (
                      <button onClick={() => handleExecuteRecurring(r.id)} disabled={isProcessing} className="bg-accent text-accent-text px-4 py-2 rounded-xl text-[9px] font-black uppercase shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all hover:bg-opacity-90 shrink-0">{isProcessing ? <i className={`${iconPrefix} fa-spinner fa-spin`}></i> : (t.language === 'en' ? 'Record' : 'Catat')}</button>
                    )}
                  </div>
                );
              }) : (
                <div className="col-span-full text-center py-8">
                  <i className={`${iconPrefix} fa-calendar-check text-theme-text/10 text-4xl mb-3`}></i>
                  <p className="text-center text-[10px] text-theme-text/30 uppercase font-black py-4">{t.language === 'en' ? 'No routines yet' : 'Belum ada rutinitas'}</p>
                  <button onClick={() => onOpenSettings?.('recurring')} className="mt-3 text-[9px] font-black text-accent uppercase underline">{t.language === 'en' ? 'Set Routine' : 'Atur Rutinitas'}</button>
                </div>
              )}
            </div>
          </div>
        );
      case 'budgets':
        return (
          <div className="p-4 sm:p-6 md:p-8 rounded-[24px] md:rounded-[32px] space-y-6 bg-theme-card border-2 border-theme-border shadow-theme">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                {t.language === 'en' ? 'Budgets' : 'Anggaran'}
                <InfoButton id="budgets" />
              </h3>
              <div className="text-[8px] font-black uppercase bg-theme-secondary/20 px-2 py-1 rounded-lg border border-theme-secondary/30 text-theme-text">{t.language === 'en' ? 'Reset: Day' : 'Reset: Tgl'} {budgetResetDay}</div>
            </div>
            <p className="text-[8px] font-bold text-theme-text/70 uppercase -mt-4">{t.language === 'en' ? 'Period: ' : 'Periode: '} {currentPeriodLabel}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              {budgets.length > 0 ? budgets.map(b => { 
                const breakdown = financialHealth.cycleSum.categoryBreakdown as Record<string, number>;
                let spent = 0;

                if (b.categoryIds && b.categoryIds.length > 0) {
                  // Custom budget with specific category IDs
                  const targetCategoryNames = b.categoryIds.map(id => {
                    const cat = categories.find(c => c.id === id);
                    return cat?.name.toLowerCase();
                  }).filter(Boolean) as string[];

                  spent = Object.entries(breakdown).reduce((acc, [cat, val]) => {
                    if (targetCategoryNames.includes(cat.toLowerCase())) {
                      return acc + Number(val);
                    }
                    return acc;
                  }, 0);
                } else {
                  // Standard category-based budget
                  const categoryObj = categories.find(c => c.name.toLowerCase() === b.category.toLowerCase());
                  if (categoryObj) {
                    const relatedCategoryNames = [
                      categoryObj.name.toLowerCase(),
                      ...categories.filter(c => c.parentId === categoryObj.id).map(c => c.name.toLowerCase())
                    ];
                    spent = Object.entries(breakdown).reduce((acc, [cat, val]) => {
                      if (relatedCategoryNames.includes(cat.toLowerCase())) {
                        return acc + Number(val);
                      }
                      return acc;
                    }, 0);
                  } else {
                    const spentEntry = Object.entries(breakdown)
                      .find(([cat]) => (cat || '').trim().toLowerCase() === (b.category || '').trim().toLowerCase());
                    spent = spentEntry ? Number(spentEntry[1]) : 0;
                  }
                }

                const limit = Number(b.limit) || 0;
                const percent = limit > 0 ? Math.min((Math.max(0, spent) / limit) * 100, 100) : 0; 
                return (
                  <div 
                    key={b.id || b.category} 
                    className="space-y-2 cursor-pointer group/budget"
                    onClick={() => setSelectedBudget(b)}
                  >
                    <div className="flex justify-between text-[10px] font-black uppercase group-hover/budget:text-accent transition-colors">
                      <span className="text-theme-text">{b.label || b.category}</span>
                      <span className={spent > limit ? 'text-rose-500' : 'text-theme-text/60'}>{formatCurrency(spent)} / {formatCurrency(limit)}</span>
                    </div>
                    <div className="h-3 bg-theme-text/10 rounded-full overflow-hidden border-2 border-theme-border group-hover/budget:border-accent transition-colors">
                      <div className={`h-full transition-all duration-500 ${spent > limit ? 'bg-rose-500 animate-pulse' : 'bg-accent'}`} style={{ width: `${Math.max(percent, spent > 0 ? 1 : 0)}%` }}></div>
                    </div>
                  </div>
                ); 
              }) : (
                <div className="col-span-full text-center py-4">
                  <p className="text-[10px] text-theme-text/30 uppercase font-black">{t.language === 'en' ? 'No budget yet' : 'Belum ada budget'}</p>
                  <button onClick={() => onOpenSettings?.('budget')} className="mt-2 text-[9px] font-black text-accent uppercase underline">{t.language === 'en' ? 'Set Budget' : 'Atur Anggaran'}</button>
                </div>
              )}
            </div>
          </div>
        );
      case 'daily_transactions':
        return (
          <div className="p-5 sm:p-6 md:p-8 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-[10px] md:text-xs font-black uppercase tracking-widest text-theme-text">
                  {chartTimeframe === 'daily' ? (t.language === 'en' ? 'Daily Activity' : 'Aktivitas Harian') :
                   chartTimeframe === 'weekly' ? (t.language === 'en' ? 'Weekly Activity' : 'Aktivitas Mingguan') :
                   chartTimeframe === 'monthly' ? (t.language === 'en' ? 'Monthly Activity' : 'Aktivitas Bulanan') :
                   (t.language === 'en' ? 'Yearly Activity' : 'Aktivitas Tahunan')}
                </h3>
                <div className="flex space-x-3">
                  {(activityFilter === 'all' || activityFilter === 'income') && (
                    <div className="flex items-center space-x-1.5 cursor-pointer" onClick={() => setActivityFilter(activityFilter === 'income' ? 'all' : 'income')}>
                      <div className="w-2 h-2 bg-emerald-400 rounded-full"></div>
                      <span className="text-[8px] font-black uppercase text-theme-text/40">{t.language === 'en' ? 'Income' : 'Masuk'}</span>
                    </div>
                  )}
                  {(activityFilter === 'all' || activityFilter === 'expense') && (
                    <div className="flex items-center space-x-1.5 cursor-pointer" onClick={() => setActivityFilter(activityFilter === 'expense' ? 'all' : 'expense')}>
                      <div className="w-2 h-2 bg-rose-400 rounded-full"></div>
                      <span className="text-[8px] font-black uppercase text-theme-text/40">{t.language === 'en' ? 'Expense' : 'Keluar'}</span>
                    </div>
                  )}
                  {activityFilter !== 'all' && (
                    <button onClick={() => setActivityFilter('all')} className="text-[7px] font-black uppercase text-accent underline ml-2">Reset</button>
                  )}
                </div>
              </div>
              
              <div className="flex bg-theme-bg p-1 rounded-xl border border-theme-border">
                {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setChartTimeframe(tf)}
                    className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase transition-all ${chartTimeframe === tf ? 'bg-theme-card text-accent shadow-theme-xs border border-theme-border' : 'text-theme-text/40 hover:text-theme-text/60'}`}
                  >
                    {tf === 'daily' ? (t.language === 'en' ? 'D' : 'H') :
                     tf === 'weekly' ? (t.language === 'en' ? 'W' : 'M') :
                     tf === 'monthly' ? (t.language === 'en' ? 'M' : 'B') :
                     (t.language === 'en' ? 'Y' : 'T')}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-48 sm:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" opacity={0.1} />
                  <XAxis 
                    dataKey="label" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fontWeight: 800, fill: 'var(--color-text)', opacity: 0.5 }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fontWeight: 800, fill: 'var(--color-text)', opacity: 0.5 }}
                    tickFormatter={(value) => value >= 1000000 ? `${(value/1000000).toFixed(1)}M` : value >= 1000 ? `${(value/1000).toFixed(0)}K` : value}
                  />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-theme-card border-2 border-theme-border p-3 rounded-xl shadow-theme">
                            <p className="text-[10px] font-black uppercase mb-2 border-b border-theme-border pb-1 text-theme-text">{payload[0].payload.label}</p>
                            <div className="space-y-1">
                              {payload.map((p, idx) => (
                                <p key={idx} className={`text-[10px] font-bold flex justify-between space-x-4 ${p.dataKey === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                  <span>{p.dataKey === 'income' ? (t.language === 'en' ? 'Income' : 'Masuk') : (t.language === 'en' ? 'Expense' : 'Keluar')}:</span>
                                  <span>{formatCurrency(p.value as number)}</span>
                                </p>
                              ))}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  {(activityFilter === 'all' || activityFilter === 'income') && (
                    <Line type="monotone" dataKey="income" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: 'var(--color-card-bg)' }} activeDot={{ r: 6, strokeWidth: 0 }} />
                  )}
                  {(activityFilter === 'all' || activityFilter === 'expense') && (
                    <Line type="monotone" dataKey="expense" stroke="#fb7185" strokeWidth={3} dot={{ r: 4, fill: '#fb7185', strokeWidth: 2, stroke: 'var(--color-card-bg)' }} activeDot={{ r: 6, strokeWidth: 0 }} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t-2 border-theme-border/10">
              <div className="text-center">
                <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.language === 'en' ? 'Daily Avg' : 'Rata2 Harian'}</p>
                <p className="text-[10px] font-black font-mono text-theme-text">{formatCurrency(activityAverages.daily)}</p>
              </div>
              <div className="text-center border-x-2 border-theme-border/10">
                <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.language === 'en' ? 'Weekly Avg' : 'Rata2 Mingguan'}</p>
                <p className="text-[10px] font-black font-mono text-theme-text">{formatCurrency(activityAverages.weekly)}</p>
              </div>
              <div className="text-center">
                <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.language === 'en' ? 'Monthly Avg' : 'Rata2 Bulanan'}</p>
                <p className="text-[10px] font-black font-mono text-theme-text">{formatCurrency(activityAverages.monthly)}</p>
              </div>
            </div>
          </div>
        );
      case 'charts':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="p-4 sm:p-5 md:p-6 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-[10px] md:text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                  {t.dashboard.asset_allocation}
                  <InfoButton id="charts" />
                </h3>
                <p className="text-[7px] md:text-[8px] font-black uppercase text-theme-text/40">Klik slice untuk detail</p>
              </div>
              <div className="h-48 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie 
                        data={allocationData} 
                        cx="50%" 
                        cy="50%" 
                        innerRadius={40} 
                        outerRadius={60} 
                        dataKey="value" 
                        stroke="var(--color-border)" 
                        strokeWidth={2}
                        onClick={(data) => setSelectedAssetGroup(data.name)}
                        className="cursor-pointer"
                      >
                        {allocationData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity cursor-pointer" />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Legend 
                        verticalAlign="bottom" 
                        content={(props) => {
                          const { payload } = props;
                          return (
                            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-4 max-h-24 overflow-y-auto custom-scrollbar px-2">
                              {payload?.map((entry: any, index: number) => (
                                <div key={`item-${index}`} className="flex items-center space-x-1.5 cursor-pointer" onClick={() => setSelectedAssetGroup(entry.value)}>
                                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></div>
                                  <span className="text-[8px] font-black uppercase text-theme-text/60 truncate max-w-[100px]">{entry.value}</span>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="p-4 sm:p-5 md:p-6 rounded-[24px] md:rounded-[32px] bg-theme-card border-2 border-theme-border shadow-theme">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-[10px] md:text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                  {t.common.budget}
                  <InfoButton id="charts" />
                </h3>
                <p className="text-[7px] md:text-[8px] font-black uppercase text-theme-text/40">Klik slice untuk detail</p>
              </div>
              <div className="h-48 sm:h-64">
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie 
                        data={pieData} 
                        cx="50%" 
                        cy="50%" 
                        innerRadius={40} 
                        outerRadius={60} 
                        dataKey="value" 
                        stroke="var(--color-border)" 
                        strokeWidth={2}
                        onClick={(data) => setSelectedCategory(data.name)}
                        className="cursor-pointer"
                      >
                        {pieData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity cursor-pointer" />)}
                      </Pie>
                      <Tooltip formatter={(value: number) => formatCurrency(value)} />
                      <Legend 
                        verticalAlign="bottom" 
                        content={(props) => {
                          const { payload } = props;
                          return (
                            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-4 max-h-24 overflow-y-auto custom-scrollbar px-2">
                              {payload?.map((entry: any, index: number) => (
                                <div key={`item-${index}`} className="flex items-center space-x-1.5 cursor-pointer" onClick={() => setSelectedCategory(entry.value)}>
                                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></div>
                                  <span className="text-[8px] font-black uppercase text-theme-text/60 truncate max-w-[100px]">{entry.value}</span>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-[10px] font-bold text-theme-text/40 mt-10 italic uppercase">{t.dashboard.no_data}</p>
                )}
              </div>
            </div>
          </div>
        );
      case 'history':
        return (
          <div className="rounded-[32px] overflow-hidden bg-theme-card border-2 border-theme-border shadow-theme">
            <div className="p-5 border-b-2 border-theme-border bg-theme-secondary/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <h3 className="text-xs font-black uppercase tracking-widest text-theme-text flex items-center">
                {t.dashboard.history}
                <InfoButton id="history" />
              </h3>
              <div className="flex items-center space-x-2 w-full sm:w-auto">
                <span className="text-[10px] font-black px-3 py-1 border-2 border-theme-border rounded-full bg-theme-card text-theme-text font-mono whitespace-nowrap">{filteredTransactions.length} item</span>
              </div>
            </div>
            <div className="divide-y-2 divide-theme-border max-h-[600px] overflow-y-auto custom-scrollbar">
              {filteredTransactions.map(t_item => { 
                const acc = accounts.find(a => a.id === t_item.accountId); 
                const targetAcc = t_item.targetAccountId ? accounts.find(a => a.id === t_item.targetAccountId) : null;
                return (
                  <div key={t_item.id} onClick={() => setEditingTransaction({...t_item})} className="p-4 flex items-center justify-between hover:bg-theme-secondary/5 transition-colors group cursor-pointer">
                    <div className="flex items-center space-x-4">
                      <div className={`w-12 h-12 rounded-2xl border-2 border-theme-border flex items-center justify-center ${t_item.type === 'income' ? 'bg-emerald-500' : t_item.type === 'transfer' ? 'bg-theme-secondary' : 'bg-rose-500'} text-white shadow-theme-xs`}>
                        <i className={`${iconPrefix} ${t_item.type === 'income' ? 'fa-arrow-up' : t_item.type === 'transfer' ? 'fa-right-left' : 'fa-arrow-down'}`}></i>
                      </div>
                      <div className="truncate max-w-[150px] sm:max-w-[250px]">
                        <div className="flex items-center space-x-2">
                          <p className="text-xs font-black truncate mb-0.5 text-theme-text">{t_item.description}</p>
                          <span className={`text-[7px] font-black px-1.5 py-0.5 rounded border border-theme-border/10 uppercase ${t_item.type === 'income' ? 'bg-emerald-500/10 text-emerald-600' : t_item.type === 'transfer' ? 'bg-theme-secondary/20 text-theme-text' : 'bg-rose-500/10 text-rose-600'}`}>
                            {t_item.type === 'income' ? (t.language === 'en' ? 'Income' : 'Masuk') : t_item.type === 'transfer' ? 'Transfer' : (t.language === 'en' ? 'Expense' : 'Keluar')}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <span className={`text-[8px] font-black bg-theme-bg border px-1.5 py-0.5 rounded uppercase ${acc || t_item.accountName ? 'border-theme-border/20 text-theme-text' : 'border-rose-500/50 text-rose-500'}`}>
                            {acc?.name || t_item.accountName || (t.language === 'en' ? 'Unknown Account' : 'Akun Tidak Diketahui')} { (targetAcc || t_item.targetAccountName) && ` -> ${targetAcc?.name || t_item.targetAccountName}`}
                          </span>
                          <span className="text-[8px] font-bold text-theme-text/40 uppercase tracking-tighter">• {t_item.category}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex items-center space-x-3">
                      <div>
                        <p className={`text-xs font-black font-mono ${t_item.type === 'income' ? 'text-emerald-600' : t_item.type === 'transfer' ? 'text-theme-text' : 'text-rose-500'}`}>
                          {t_item.type === 'income' ? '+' : t_item.type === 'transfer' ? (filters.accountId === t_item.targetAccountId ? '+' : filters.accountId === t_item.accountId ? '-' : '⇄ ') : '-'}{formatCurrency(t_item.amount)}
                        </p>
                        <p className="text-[8px] font-bold text-theme-text/40 font-mono mt-0.5">
                          {new Date(t_item.date).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          {t_item.lastModified && (
                            <span className="italic ml-1 text-theme-text/30" title={new Date(t_item.lastModified).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID')}>
                              (Edited)
                            </span>
                          )}
                        </p>
                      </div>
                      <i className={`${iconPrefix} fa-chevron-right text-[10px] text-theme-text/20 opacity-0 group-hover:opacity-100 transition-opacity`}></i>
                    </div>
                  </div>
                ); 
              })}
              {filteredTransactions.length === 0 && <div className="p-10 text-center text-xs font-bold text-theme-text/40 uppercase italic">{t.dashboard.no_data}</div>}
            </div>
          </div>
        );
      case 'audit':
        return (
          <div className="rounded-[32px] overflow-hidden bg-theme-card border-2 border-theme-border shadow-theme">
            <div className="p-5 border-b-2 border-theme-border bg-theme-secondary/10 flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <h3 className="text-xs font-black text-theme-text uppercase tracking-widest flex items-center">
                  <i className={`${iconPrefix} fa-fingerprint mr-3 text-rose-500`}></i> {t.dashboard.audit_log}
                  <InfoButton id="audit" />
                  <span className="ml-2 text-[8px] opacity-30">({auditLogs.length} entries)</span>
                </h3>
                <button 
                  onClick={() => financeService.getAuditLogs().then(setAuditLogs)}
                  className="w-8 h-8 rounded-lg border-2 border-theme-border flex items-center justify-center text-theme-text hover:bg-accent hover:text-accent-text transition-all"
                  title={t.dashboard.refresh}
                >
                  <i className={`${iconPrefix} fa-rotate text-[10px]`}></i>
                </button>
              </div>
              <button 
                onClick={() => googleSheetsService.exportAuditLogsToCSV(auditLogs)}
                className="text-[9px] font-black uppercase bg-theme-bg hover:bg-theme-secondary/20 text-theme-text px-3 py-1.5 rounded-lg border border-theme-border transition-all flex items-center space-x-2"
              >
                <i className={`${iconPrefix} fa-download`}></i>
                <span>{t.language === 'en' ? 'Download Log' : 'Unduh Log'}</span>
              </button>
            </div>
            <div className="p-4 max-h-[400px] overflow-y-auto custom-scrollbar font-mono space-y-3">
              {auditLogs.length > 0 ? auditLogs.map(log => (
                <div key={log.id} className="group border-l-2 border-theme-border/20 pl-4 py-2 transition-colors hover:border-emerald-400">
                  <div className="flex justify-between items-start mb-1">
                    <div className="flex items-center space-x-2">
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded border ${
                        log.action === 'CREATE' ? 'bg-emerald-900/30 text-emerald-400 border-emerald-400/30' :
                        log.action === 'UPDATE' ? 'bg-amber-900/30 text-amber-400 border-amber-400/30' :
                        log.action === 'DELETE' ? 'bg-rose-900/30 text-rose-400 border-rose-400/30' :
                        'bg-theme-bg text-theme-text/40 border-theme-border/20'
                      }`}>
                        {log.action}
                      </span>
                      <span className="text-[8px] font-black text-theme-text/50 uppercase">{log.entityType}</span>
                    </div>
                    <span className="text-[7px] font-bold text-theme-text/60">
                      {new Date(log.timestamp).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID', { 
                        day: '2-digit', 
                        month: 'short', 
                        year: 'numeric',
                        hour: '2-digit', 
                        minute: '2-digit', 
                        second: '2-digit' 
                      })}
                    </span>
                  </div>
                  <p className="text-[10px] text-theme-text/90 leading-relaxed">{log.description}</p>
                  
                  {(log.oldValue || log.newValue) && (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {log.oldValue && (
                        <div className="bg-theme-bg/50 p-2 rounded-lg border border-theme-border/10">
                          <p className="text-[7px] font-black text-theme-text/50 uppercase mb-1">Sebelum</p>
                          <pre className="text-[8px] text-rose-500 dark:text-rose-300/80 overflow-x-auto whitespace-pre-wrap">
                            {typeof log.oldValue === 'object' ? JSON.stringify(log.oldValue, null, 1) : String(log.oldValue)}
                          </pre>
                        </div>
                      )}
                      {log.newValue && (
                        <div className="bg-theme-bg/50 p-2 rounded-lg border border-theme-border/10">
                          <p className="text-[7px] font-black text-theme-text/50 uppercase mb-1">Sesudah</p>
                          <pre className="text-[8px] text-emerald-600 dark:text-emerald-300/80 overflow-x-auto whitespace-pre-wrap">
                            {typeof log.newValue === 'object' ? JSON.stringify(log.newValue, null, 1) : String(log.newValue)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )) : (
                <div className="py-10 text-center">
                  <i className={`${iconPrefix} fa-ghost text-theme-text/30 text-3xl mb-3`}></i>
                  <p className="text-[10px] font-black text-theme-text/60 uppercase italic">{t.dashboard.no_data}</p>
                </div>
              )}
            </div>
          </div>
        );
      default: return null;
    }
  };

  const handleQuickPay = (acc: Account) => {
    const isInstallment = acc.debtMetadata && acc.debtMetadata.installmentAmount > 0;
    const installmentNumber = isInstallment ? ((acc.debtMetadata!.tenor || 0) - (acc.debtMetadata!.remainingTenor || 0) + 1) : 0;
    const desc = isInstallment 
      ? `Cicilan ke-${installmentNumber} ${acc.name}`
      : `Bayar Hutang ${acc.name}`;

    setDraftTransaction({
      description: desc,
      amount: acc.debtMetadata?.installmentAmount || 0,
      type: 'transfer',
      category: 'Transfer',
      accountId: accounts.find(a => a.type !== 'liability')?.id || '',
      targetAccountId: acc.id,
      date: new Date().toISOString()
    });
  };

  const renderWidget = (id: string) => {
    const idx = widgets.findIndex(w => w.id === id);
    const widget = widgets[idx];
    if (!widget || (!widget.isVisible && !isCustomizeMode)) return null;
    return (
      <div key={id} className={`relative group/widget ${!widget.isVisible ? 'opacity-40 grayscale scale-95' : ''}`}>
        {isCustomizeMode && (
          <div className="absolute -top-5 -right-2 flex space-x-2 z-[20]">
            <button onClick={(e) => { e.stopPropagation(); moveWidget(idx, 'up'); }} disabled={idx === 0} className="w-10 h-10 bg-theme-card border-2 border-theme-border rounded-xl shadow-theme-sm flex items-center justify-center text-accent disabled:opacity-30"><i className={`${iconPrefix} fa-chevron-up`}></i></button>
            <button onClick={(e) => { e.stopPropagation(); moveWidget(idx, 'down'); }} disabled={idx === widgets.length - 1} className="w-10 h-10 bg-theme-card border-2 border-theme-border rounded-xl shadow-theme-sm flex items-center justify-center text-accent disabled:opacity-30"><i className={`${iconPrefix} fa-chevron-down`}></i></button>
            <button onClick={(e) => { e.stopPropagation(); toggleWidgetVisibility(id); }} className={`w-10 h-10 border-2 border-theme-border rounded-xl shadow-theme-sm flex items-center justify-center ${widget.isVisible ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}><i className={`${iconPrefix} ${widget.isVisible ? 'fa-eye-slash' : 'fa-eye'}`}></i></button>
          </div>
        )}
        <div className={isCustomizeMode ? 'border-2 border-dashed border-accent p-2 rounded-[40px] animate-pulse' : ''}>{renderWidgetContent(id)}</div>
      </div>
    );
  };

  const editingCategories = useMemo(() => {
    if (!editingTransaction || !categories) return [];
    const filtered = categories.filter(c => c.type === editingTransaction.type);
    // Sort so parents come before their children
    const parents = filtered.filter(c => !c.parentId);
    const result: Category[] = [];
    parents.forEach(p => {
      result.push(p);
      const children = filtered.filter(c => c.parentId === p.id);
      result.push(...children);
    });
    return result;
  }, [editingTransaction, categories]);

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-4 md:p-8 space-y-6 md:space-y-8 custom-scrollbar bg-theme-bg pb-32">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center px-1 sticky top-0 bg-theme-bg z-[40] py-2 md:py-4 gap-3 sm:gap-0">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-theme-text uppercase tracking-tight leading-none truncate">{t.dashboard.title}</h2>
          <p className="text-[8px] md:text-[10px] font-bold text-theme-text/40 uppercase mt-1 flex items-center">
            <i className={`${iconPrefix} fa-clock mr-1.5 opacity-50`}></i>
            {t.dashboard.last_updated}:
            <span className="font-mono ml-1">{lastSyncTime.toLocaleTimeString(t.language === 'en' ? 'en-US' : 'id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2 w-full sm:w-auto justify-end">
          
          <button 
            onClick={() => onGenerateReport?.({ start: cycle.start, end: cycle.end })} 
            className="group h-9 sm:h-10 md:h-11 px-2.5 md:px-3 bg-theme-card border-2 border-theme-border rounded-xl flex items-center text-accent shadow-theme-sm transition-all hover:bg-accent hover:text-white" 
            title={t.dashboard.generate_report}
          >
            <i className={`${iconPrefix} fa-file-invoice-dollar text-xs sm:text-sm md:text-base mb-[1px]`}></i>
            <div className="overflow-hidden transition-all max-w-0 group-hover:max-w-[150px] opacity-0 group-hover:opacity-100 ml-0 group-hover:ml-2 flex items-center">
              <span className="text-[10px] md:text-[11px] font-black uppercase whitespace-nowrap leading-none">{t.language === 'en' ? 'Report' : 'Laporan'}</span>
            </div>
          </button>

          <button onClick={() => setIsCustomizeMode(!isCustomizeMode)} className={`group h-9 sm:h-10 md:h-11 px-2.5 md:px-3 rounded-xl border-2 border-theme-border flex items-center transition-all shadow-theme-sm ${isCustomizeMode ? 'bg-accent text-white scale-105 shadow-theme' : 'bg-theme-card text-theme-text hover:bg-theme-secondary hover:text-theme-secondary-text'}`} title={t.dashboard.customize}>
            <i className={`${iconPrefix} fa-layer-group text-xs sm:text-sm md:text-base mb-[1px]`}></i>
            <div className={`overflow-hidden transition-all flex items-center ${(isCustomizeMode) ? 'max-w-[150px] opacity-100 ml-2' : 'max-w-0 opacity-0 group-hover:max-w-[150px] group-hover:opacity-100 ml-0 group-hover:ml-2'}`}>
              <span className="text-[10px] md:text-[11px] font-black uppercase whitespace-nowrap leading-none">{t.language === 'en' ? 'Layout' : 'Tata Letak'}</span>
            </div>
          </button>

          <button onClick={() => setShowFilters(!showFilters)} className={`group h-9 sm:h-10 md:h-11 px-2.5 md:px-3 rounded-xl border-2 border-theme-border flex items-center relative transition-all shadow-theme-sm ${showFilters ? 'bg-theme-border text-white scale-105 shadow-theme' : 'bg-theme-card text-theme-text hover:bg-theme-secondary hover:text-theme-secondary-text'}`} title={t.dashboard.filter}>
            {isAnyFilterActive && <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 border-2 border-white rounded-full z-10"></div>}
            <i className={`${iconPrefix} fa-filter text-xs sm:text-sm md:text-base mb-[1px]`}></i>
            <div className={`overflow-hidden transition-all flex items-center ${(showFilters) ? 'max-w-[150px] opacity-100 ml-2' : 'max-w-0 opacity-0 group-hover:max-w-[150px] group-hover:opacity-100 ml-0 group-hover:ml-2'}`}>
              <span className="text-[10px] md:text-[11px] font-black uppercase whitespace-nowrap leading-none">{t.language === 'en' ? 'Filter' : 'Saring'}</span>
            </div>
          </button>

          <button onClick={onSync} className="group h-9 sm:h-10 md:h-11 px-2.5 md:px-3 bg-theme-secondary border-2 border-theme-border rounded-xl flex items-center text-theme-secondary-text shadow-theme-sm transition-all hover:bg-theme-card hover:text-theme-text" title={t.dashboard.refresh}>
            <i className={`${iconPrefix} fa-rotate ${isSyncing ? 'fa-spin' : ''} text-xs sm:text-sm md:text-base mb-[1px]`}></i>
            <div className={`overflow-hidden transition-all flex items-center ${isSyncing ? 'max-w-[150px] opacity-100 ml-2' : 'max-w-0 opacity-0 group-hover:max-w-[150px] group-hover:opacity-100 ml-0 group-hover:ml-2'}`}>
              <span className="text-[10px] md:text-[11px] font-black uppercase whitespace-nowrap leading-none">{t.language === 'en' ? 'Sync' : 'Sinkron'}</span>
            </div>
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-theme-card border-2 border-theme-border rounded-[32px] p-6 shadow-theme animate-in slide-in-from-top duration-300 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-theme-text/50">
              {t.language === 'en' ? 'Data Filter Center' : 'Pusat Saringan Data'}
            </h3>
            <button 
              onClick={() => { 
                setFilters({ category: 'All', type: 'All', search: '', minAmount: '', maxAmount: '', accountId: 'All' }); 
                setDashboardPeriod({ mode: 'cycle', month: new Date().getMonth(), year: new Date().getFullYear(), startDate: '', endDate: '' });
                onClearOverrides?.(); 
              }} 
              className="text-[9px] font-black uppercase text-rose-500 underline"
            >
              {t.language === 'en' ? 'Reset Filters' : 'Reset Saringan'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Period Selection */}
            <div className="lg:col-span-3 space-y-4">
              <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">
                {t.language === 'en' ? 'Global Dashboard Period' : 'Periode Dashboard Global'}
              </label>
              <div className="flex flex-wrap gap-2">
                {['cycle', 'custom', 'all'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setDashboardPeriod(prev => ({ ...prev, mode: m as any }))}
                    className={`px-4 py-2 rounded-xl border-2 border-theme-border text-[9px] font-black uppercase transition-all ${dashboardPeriod.mode === m ? 'bg-accent text-accent-text scale-105' : 'bg-theme-bg text-theme-text/40'}`}
                  >
                    {m === 'cycle' ? (t.language === 'en' ? 'Accounting Cycle' : 'Siklus Pembukuan') : m === 'custom' ? (t.language === 'en' ? 'Custom Range' : 'Rentang Bebas') : (t.language === 'en' ? 'Lifetime' : 'Selamanya')}
                  </button>
                ))}
              </div>

              {dashboardPeriod.mode === 'cycle' && (
                <div className="flex items-center space-x-2 animate-in fade-in slide-in-from-left-2">
                  <select 
                    value={dashboardPeriod.month} 
                    onChange={(e) => setDashboardPeriod(prev => ({ ...prev, month: parseInt(e.target.value) }))}
                    className="bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text"
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <option key={i} value={i}>
                        {new Date(2000, i).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                  <select 
                    value={dashboardPeriod.year} 
                    onChange={(e) => setDashboardPeriod(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                    className="bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text"
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <option key={i} value={new Date().getFullYear() - i}>
                        {new Date().getFullYear() - i}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {dashboardPeriod.mode === 'custom' && (
                <div className="flex items-center space-x-2 animate-in fade-in slide-in-from-left-2">
                  <input type="date" value={dashboardPeriod.startDate || ''} onChange={e => setDashboardPeriod(prev => ({ ...prev, startDate: e.target.value }))} className="flex-1 bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black text-theme-text" />
                  <div className="font-black text-theme-text/20">-</div>
                  <input type="date" value={dashboardPeriod.endDate || ''} onChange={e => setDashboardPeriod(prev => ({ ...prev, endDate: e.target.value }))} className="flex-1 bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black text-theme-text" />
                </div>
              )}
            </div>

            {/* Existing Sub-Filters */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black uppercase text-theme-text/40 ml-1">{t.language === 'en' ? 'Transaction Type' : 'Jenis Transaksi'}</label>
              <select value={filters.type || 'All'} onChange={e => setFilters({...filters, type: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                <option value="All">{t.language === 'en' ? 'ALL TYPES' : 'SEMUA JENIS'}</option>
                <option value="income">{t.language === 'en' ? 'INCOME (+)' : 'PEMASUKAN (+)'}</option>
                <option value="expense">{t.language === 'en' ? 'EXPENSE (-)' : 'PENGELUARAN (-)'}</option>
                <option value="transfer">{t.language === 'en' ? 'TRANSFER (<>)' : 'TRANSFER (<>)'}</option>
              </select>
            </div>

            {/* Akun */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Financial Account' : 'Akun Keuangan'}</label>
              <select value={filters.accountId || 'All'} onChange={e => setFilters({...filters, accountId: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                <option value="All">{t.language === 'en' ? 'ALL ACCOUNTS' : 'SEMUA AKUN'}</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            {/* Kategori */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Category' : 'Kategori'}</label>
              <select value={filters.category || 'All'} onChange={e => setFilters({...filters, category: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                <option value="All">{t.language === 'en' ? 'ALL CATEGORIES' : 'SEMUA KATEGORI'}</option>
                {categories.filter(c => !c.parentId).map(parent => (
                  <React.Fragment key={parent.id}>
                    <option value={parent.name}>{parent.name}</option>
                    {categories.filter(c => c.parentId === parent.id).map(sub => (
                      <option key={sub.id} value={sub.name}>&nbsp;&nbsp;└─ {sub.name}</option>
                    ))}
                  </React.Fragment>
                ))}
              </select>
            </div>

            {/* Batas Nominal */}
            <div className="space-y-1.5 lg:col-span-1">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Amount (Min - Max)' : 'Nominal (Min - Max)'}</label>
              <div className="flex space-x-2">
                <input type="text" value={formatValue(filters.minAmount || '', t.language)} onChange={e => setFilters({...filters, minAmount: unformatValue(e.target.value)})} placeholder={t.language === 'en' ? 'Min (e.g. 10000)' : 'Min (cth. 10000)'} className="flex-1 bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-[10px] font-mono font-bold text-theme-text transition-all" />
                <input type="text" value={formatValue(filters.maxAmount || '', t.language)} onChange={e => setFilters({...filters, maxAmount: unformatValue(e.target.value)})} placeholder={t.language === 'en' ? 'Max (e.g. 50000)' : 'Max (cth. 50000)'} className="flex-1 bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-[10px] font-mono font-bold text-theme-text transition-all" />
              </div>
            </div>

            {/* Pencarian Keterangan */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
              <label className="text-[9px] font-black uppercase text-theme-text/50 ml-1">{t.language === 'en' ? 'Search Description' : 'Cari Keterangan'}</label>
              <input type="text" value={filters.search || ''} onChange={e => setFilters({...filters, search: e.target.value})} placeholder={t.language === 'en' ? 'Type description to search...' : 'Ketik deskripsi untuk mencari...'} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black text-theme-text" />
            </div>
          </div>
        </div>
      )}

      {isCustomizeMode && (<div className="bg-theme-secondary border-2 border-theme-border rounded-2xl p-4 shadow-theme flex justify-between items-center"><p className="text-[10px] font-black uppercase tracking-widest text-theme-text"><i className={`${iconPrefix} fa-hand-pointer mr-3 animate-bounce`}></i> {t.language === 'en' ? 'Layout Edit Mode' : 'Mode Edit Tata Letak'}</p><button onClick={() => setIsCustomizeMode(false)} className="bg-theme-card text-theme-text border-2 border-theme-border px-4 py-2 rounded-xl text-[9px] font-black uppercase shadow-theme-xs">{t.language === 'en' ? 'Done' : 'Selesai'}</button></div>)}

      <div className="space-y-10">
        {transactions.length === 0 ? (
          <EmptyState />
        ) : (
          (widgets || []).map(w => renderWidget(w.id))
        )}
      </div>

      {isCustomizeMode && (
        <div className="mt-12 p-8 border-2 border-dashed border-theme-border/30 rounded-[40px] space-y-4">
           <h3 className="text-xs font-black uppercase text-theme-text/40 text-center tracking-widest">{t.language === 'en' ? 'Widget Warehouse (Hidden)' : 'Gudang Widget (Hidden)'}</h3>
           <div className="flex flex-wrap gap-3 justify-center">
             {(widgets || []).filter(w => !w.isVisible).map(w => (
               <button key={w.id} onClick={() => toggleWidgetVisibility(w.id)} className="bg-theme-card border-2 border-theme-border px-4 py-3 rounded-2xl text-[10px] font-black uppercase shadow-theme-xs flex items-center"><i className={`${iconPrefix} fa-plus mr-2`}></i>{w.label}</button>
             ))}
             {(widgets || []).every(w => w.isVisible) && <p className="text-[9px] font-bold text-theme-text/30 uppercase italic">{t.language === 'en' ? 'All widgets are active' : 'Semua widget sudah aktif'}</p>}
           </div>
        </div>
      )}

      {editingTransaction && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-sm rounded-[40px] p-8 space-y-5 border-2 border-theme-border shadow-theme animate-in zoom-in-95">
            <div className="flex justify-between items-center"><h3 className="text-xl font-black uppercase text-theme-text">{t.language === 'en' ? 'Data Correction' : 'Koreksi Data'}</h3><button onClick={() => setEditingTransaction(null)} className="text-theme-text"><i className={`${iconPrefix} fa-xmark text-xl`}></i></button></div>
            <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Type' : 'Tipe'}</label>
                 <select value={editingTransaction.type} onChange={e => {
                   const newType = e.target.value as 'income' | 'expense' | 'transfer';
                   let newCategory = editingTransaction.category;
                   if (newType === 'transfer') newCategory = 'Transfer';
                   else if (editingTransaction.type === 'transfer') {
                     // Need to pick a category of the new type
                     const possibleCats = categories.filter(c => c.type === newType);
                     newCategory = possibleCats.length > 0 ? possibleCats[0].name : 'Lainnya';
                   }
                   setEditingTransaction({...editingTransaction, type: newType, category: newCategory});
                 }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text mb-2">
                   <option value="expense">{t.language === 'en' ? 'EXPENSE' : 'PENGELUARAN'}</option>
                   <option value="income">{t.language === 'en' ? 'INCOME' : 'PEMASUKAN'}</option>
                   <option value="transfer">TRANSFER</option>
                 </select>
              </div>
              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Description' : 'Keterangan'}</label><input type="text" value={editingTransaction.description || ''} onChange={e => setEditingTransaction({...editingTransaction, description: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" /></div>
              
              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Amount' : 'Nominal'}</label><input type="text" value={formatValue(editingTransaction.amount || 0, t.language)} onChange={e => setEditingTransaction({...editingTransaction, amount: parseFloat(unformatValue(e.target.value)) || 0})} placeholder={t.language === 'en' ? 'Amount (e.g. 50000)' : 'Nominal (cth. 50000)'} className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" /></div>
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Category' : 'Kategori'}</label>
                    <select value={editingTransaction.category || ''} onChange={e => setEditingTransaction({...editingTransaction, category: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                      {editingTransaction.type === 'transfer' ? <option value="Transfer">TRANSFER</option> : editingCategories.map(c => (
                        <option key={c.id} value={c.name}>
                          {c.parentId ? `\u00A0\u00A0└─ ${c.name}` : c.name}
                        </option>
                      ))}
                    </select>
                 </div>
              </div>

              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Time & Date' : 'Waktu & Tanggal'}</label><input type="datetime-local" value={formatDateTimeInput(editingTransaction.date)} onChange={e => setEditingTransaction({...editingTransaction, date: new Date(e.target.value).toISOString()})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text" /></div>
              
              <div className="grid grid-cols-1 gap-3">
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{editingTransaction.type === 'transfer' ? (t.language === 'en' ? 'From Account' : 'Dari Akun') : (t.language === 'en' ? 'Account' : 'Akun')}</label>
                    <select value={editingTransaction.accountId || ''} onChange={e => {
                      const acc = accounts.find(a => a.id === e.target.value);
                      setEditingTransaction({...editingTransaction, accountId: e.target.value, accountName: acc?.name || ''})
                    }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                      {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                 </div>
                 {editingTransaction.type === 'transfer' && (
                   <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'To Account' : 'Ke Akun'}</label>
                      <select value={editingTransaction.targetAccountId || ''} onChange={e => {
                        const acc = accounts.find(a => a.id === e.target.value);
                        setEditingTransaction({...editingTransaction, targetAccountId: e.target.value, targetAccountName: acc?.name || ''})
                      }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                   </div>
                 )}
              </div>
            </div>
            <div className="pt-2"><button onClick={handleSaveEdit} disabled={isProcessing} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl text-xs font-black shadow-theme-sm uppercase active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">{isProcessing ? '...' : (t.language === 'en' ? 'Update Data' : 'Update Data')}</button><button onClick={() => { if(window.confirm(t.language === 'en' ? "Delete this record permanently? Balance will be restored automatically." : "Hapus catatan ini selamanya? Saldo akan dikembalikan otomatis.")) onDeleteTransaction(editingTransaction.id).then(() => { onSync(); setEditingTransaction(null); }); }} className="w-full py-3 text-rose-500 text-[10px] font-black uppercase hover:underline">{t.language === 'en' ? 'Delete Permanently' : 'Hapus Permanen'}</button></div>
          </div>
        </div>
      )}

      {draftTransaction && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-sm rounded-[40px] p-8 space-y-5 border-2 border-theme-border shadow-theme animate-in zoom-in-95">
            <div className="flex justify-between items-center"><h3 className="text-xl font-black uppercase text-theme-text">{t.language === 'en' ? 'Save Transaction' : 'Simpan Transaksi'}</h3><button onClick={() => setDraftTransaction(null)} className="text-theme-text"><i className={`${iconPrefix} fa-xmark text-xl`}></i></button></div>
            <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Type' : 'Tipe'}</label>
                 <select value={draftTransaction.type} onChange={e => {
                   const newType = e.target.value as 'income' | 'expense' | 'transfer';
                   let newCategory = draftTransaction.category || '';
                   if (newType === 'transfer') newCategory = 'Transfer';
                   else if (draftTransaction.type === 'transfer') {
                     const possibleCats = categories.filter(c => c.type === newType);
                     newCategory = possibleCats.length > 0 ? possibleCats[0].name : 'Lainnya';
                   }
                   setDraftTransaction({...draftTransaction, type: newType, category: newCategory});
                 }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text mb-2">
                   <option value="expense">{t.language === 'en' ? 'EXPENSE' : 'PENGELUARAN'}</option>
                   <option value="income">{t.language === 'en' ? 'INCOME' : 'PEMASUKAN'}</option>
                   <option value="transfer">TRANSFER</option>
                 </select>
              </div>
              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Description' : 'Keterangan'}</label><input type="text" value={draftTransaction.description || ''} onChange={e => setDraftTransaction({...draftTransaction, description: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text" /></div>
              
              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Amount' : 'Nominal'}</label><input type="text" value={formatValue(draftTransaction.amount || 0, t.language)} onChange={e => setDraftTransaction({...draftTransaction, amount: parseFloat(unformatValue(e.target.value)) || 0})} placeholder={t.language === 'en' ? 'Amount (e.g. 50000)' : 'Nominal (cth. 50000)'} className="w-full bg-theme-bg hover:bg-theme-secondary/20 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all" /></div>
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Category' : 'Kategori'}</label>
                    <select value={draftTransaction.category || ''} onChange={e => setDraftTransaction({...draftTransaction, category: e.target.value})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                      {draftTransaction.type === 'transfer' ? <option value="Transfer">TRANSFER</option> : categories.filter(c => c.type === draftTransaction.type).map(c => (
                        <option key={c.id} value={c.name}>
                          {c.parentId ? `\u00A0\u00A0└─ ${c.name}` : c.name}
                        </option>
                      ))}
                    </select>
                 </div>
              </div>

              <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'Time & Date' : 'Waktu & Tanggal'}</label><input type="datetime-local" value={formatDateTimeInput(draftTransaction.date || new Date().toISOString())} onChange={e => setDraftTransaction({...draftTransaction, date: new Date(e.target.value).toISOString()})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text" /></div>
              
              <div className="grid grid-cols-1 gap-3">
                 <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{draftTransaction.type === 'transfer' ? (t.language === 'en' ? 'From Account' : 'Dari Akun') : (t.language === 'en' ? 'Account' : 'Akun')}</label>
                    <select value={draftTransaction.accountId || ''} onChange={e => {
                      const acc = accounts.find(a => a.id === e.target.value);
                      setDraftTransaction({...draftTransaction, accountId: e.target.value, accountName: acc?.name || ''})
                    }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                      <option value="">{t.language === 'en' ? 'Select Account' : 'Pilih Akun'}</option>
                      {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                 </div>
                 {draftTransaction.type === 'transfer' && (
                   <div className="space-y-1"><label className="text-[10px] font-black uppercase text-theme-text/50">{t.language === 'en' ? 'To Account' : 'Ke Akun'}</label>
                      <select value={draftTransaction.targetAccountId || ''} onChange={e => {
                        const acc = accounts.find(a => a.id === e.target.value);
                        setDraftTransaction({...draftTransaction, targetAccountId: e.target.value, targetAccountName: acc?.name || ''})
                      }} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-3 text-[10px] font-black uppercase text-theme-text">
                        <option value="">{t.language === 'en' ? 'Select Target' : 'Pilih Tujuan'}</option>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                   </div>
                 )}
              </div>
            </div>
            <div className="pt-2"><button onClick={handleSaveDraft} disabled={isProcessing || !draftTransaction.amount || !draftTransaction.accountId} className="w-full py-4 bg-accent text-accent-text border-2 border-theme-border rounded-2xl text-xs font-black shadow-theme-sm uppercase active:translate-x-1 active:translate-y-1 active:shadow-none transition-all disabled:opacity-50">{isProcessing ? '...' : (t.language === 'en' ? 'Save Transaction' : 'Simpan Transaksi')}</button></div>
          </div>
        </div>
      )}

      {selectedCategory && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-lg rounded-[40px] p-0 border-2 border-theme-border shadow-theme animate-in zoom-in-95 overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight text-theme-text">{t.language === 'en' ? 'Detail: ' : 'Detail: '} {selectedCategory}</h3>
                <p className="text-[10px] font-black uppercase text-theme-text/60">{t.language === 'en' ? 'Total: ' : 'Total: '} {formatCurrency(categoryTransactions.reduce((s, t) => s + Number(t.amount), 0))}</p>
              </div>
              <button onClick={() => setSelectedCategory(null)} className="w-12 h-12 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-xs hover:bg-rose-500 hover:text-white transition-all text-theme-text">
                <i className={`${iconPrefix} fa-xmark text-xl`}></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y-2 divide-theme-border">
              {categoryTransactions.length > 0 ? categoryTransactions.map(t_item => {
                const acc = accounts.find(a => a.id === t_item.accountId);
                return (
                  <div key={t_item.id} className="p-4 flex items-center justify-between hover:bg-theme-secondary/5 transition-colors group">
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 rounded-xl border-2 border-theme-border flex items-center justify-center ${t_item.type === 'income' ? 'bg-emerald-400' : t_item.type === 'transfer' ? 'bg-amber-400' : 'bg-rose-500'} text-white shadow-theme-xs`}>
                        <i className={`${iconPrefix} ${t_item.type === 'income' ? 'fa-arrow-up' : t_item.type === 'transfer' ? 'fa-right-left' : 'fa-arrow-down'}`}></i>
                      </div>
                      <div className="truncate max-w-[150px] sm:max-w-[250px]">
                        <p className="text-xs font-black truncate mb-0.5 text-theme-text">{t_item.description}</p>
                        <div className="flex items-center space-x-2">
                          <span className="text-[8px] font-black bg-theme-bg border border-theme-border/20 px-1.5 py-0.5 rounded uppercase text-theme-text">{acc?.name || 'Rekening'}</span>
                          <span className="text-[8px] font-bold text-theme-text/40 uppercase tracking-tighter">
                            • {new Date(t_item.date).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID')}
                            {t_item.lastModified && (
                              <span className="italic ml-1 opacity-70 normal-case" title={new Date(t_item.lastModified).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID')}>
                                (Edited)
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-black font-mono ${t_item.type === 'income' ? 'text-emerald-600' : t_item.type === 'transfer' ? 'text-amber-600' : 'text-rose-500'}`}>
                        {t_item.type === 'income' ? '+' : '-'}{formatCurrency(t_item.amount)}
                      </p>
                    </div>
                  </div>
                );
              }) : (
                <div className="p-10 text-center text-xs font-bold text-theme-text/40 uppercase italic">{t.language === 'en' ? 'No transactions found' : 'Tidak ada transaksi ditemukan'}</div>
              )}
            </div>
            <div className="p-6 bg-theme-bg border-t-2 border-theme-border flex justify-center">
              <button 
                onClick={() => {
                  setFilters({ ...filters, category: selectedCategory });
                  setSelectedCategory(null);
                  setShowFilters(true);
                }} 
                className="px-6 py-3 bg-accent text-accent-text border-2 border-theme-border rounded-2xl font-black uppercase text-[10px] shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
              >
                Lihat di Riwayat Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedAssetGroup && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-lg rounded-[40px] p-0 border-2 border-theme-border shadow-theme-lg animate-in zoom-in-95 overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-6 border-b-2 border-theme-border bg-accent text-accent-text flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight">{selectedAssetGroup}</h3>
                <p className="text-[10px] font-black uppercase text-accent-text/60">Total: {formatCurrency(assetGroupAccounts.reduce((s, a) => s + Math.abs(Number(a.balance)), 0))}</p>
              </div>
              <button onClick={() => setSelectedAssetGroup(null)} className="w-12 h-12 bg-theme-card text-theme-text border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-xs hover:bg-rose-500 hover:text-white transition-all">
                <i className={`${iconPrefix} fa-xmark text-xl`}></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y-2 divide-theme-border p-4 space-y-3">
              {assetGroupAccounts.length > 0 ? assetGroupAccounts.map(acc => (
                <div key={acc.id} className="p-4 bg-theme-bg border-2 border-theme-border rounded-2xl shadow-theme-xs flex justify-between items-center">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-theme-secondary/20 flex items-center justify-center border-2 border-theme-border">
                      <i className={`${iconPrefix} ${
                        acc.type === 'bank' ? 'fa-building-columns' : 
                        acc.type === 'cash' ? 'fa-wallet' : 
                        acc.type === 'ewallet' ? 'fa-mobile-retro' :
                        acc.type === 'savings' ? 'fa-piggy-bank' : 
                        acc.type === 'liability' ? 'fa-hand-holding-dollar' : 'fa-chart-line'
                      } text-theme-text opacity-50`}></i>
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase text-theme-text">{acc.name}</p>
                      <p className="text-[9px] font-bold text-theme-text/40 uppercase">{acc.type}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-xs font-black font-mono ${acc.type === 'liability' ? 'text-rose-500' : 'text-accent'}`}>
                      {formatCurrency(Math.abs(acc.balance))}
                    </p>
                  </div>
                </div>
              )) : (
                <div className="p-10 text-center text-xs font-bold text-theme-text/40 uppercase italic">{t.dashboard.no_accounts}</div>
              )}
            </div>
            <div className="p-6 bg-theme-bg border-t-2 border-theme-border flex justify-center">
              <button 
                onClick={() => setSelectedAssetGroup(null)} 
                className="px-8 py-3 bg-theme-card text-theme-text border-2 border-theme-border rounded-2xl font-black uppercase text-[10px] shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
              >
                {t.common.done}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account History Modal */}
      {selectedAccountForHistory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-theme-text/20 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-theme-card border-2 border-theme-border rounded-[40px] shadow-theme overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary/10 flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className={`w-12 h-12 rounded-2xl border-2 border-theme-border flex items-center justify-center bg-theme-card text-accent shadow-theme-sm`}>
                  <i className={`${iconPrefix} fa-history`}></i>
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-widest text-theme-text">{selectedAccountForHistory.name}</h3>
                  <p className="text-[9px] font-bold text-theme-text/40 uppercase">{t.language === 'en' ? 'Transaction History' : 'Riwayat Transaksi'}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedAccountForHistory(null)}
                className="w-10 h-10 rounded-xl border-2 border-theme-border flex items-center justify-center text-theme-text hover:bg-rose-500 hover:text-white transition-all"
              >
                <i className={`${iconPrefix} fa-xmark`}></i>
              </button>
            </div>
            
            <div className="p-6 bg-theme-bg/30 border-b-2 border-theme-border flex justify-between items-center">
              <div className="text-left">
                <p className="text-[8px] font-black uppercase text-theme-text/40 mb-1">{t.language === 'en' ? 'Current Balance' : 'Saldo Saat Ini'}</p>
                <p className={`text-xl font-black font-mono ${selectedAccountForHistory.type === 'liability' ? 'text-rose-500' : 'text-accent'}`}>
                  {selectedAccountForHistory.type === 'liability' ? formatCurrency(Math.abs(selectedAccountForHistory.balance)) : formatCurrency(selectedAccountForHistory.balance)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[8px] font-black uppercase text-theme-text/40 mb-1">{t.language === 'en' ? 'Account Type' : 'Tipe Akun'}</p>
                <p className="text-[10px] font-black uppercase text-theme-text">{selectedAccountForHistory.type}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y-2 divide-theme-border">
              {filteredTransactions
                .filter(t_item => t_item.accountId === selectedAccountForHistory.id || t_item.targetAccountId === selectedAccountForHistory.id)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map(t_item => {
                  const isIncoming = t_item.targetAccountId === selectedAccountForHistory.id || t_item.type === 'income';
                  return (
                    <div key={t_item.id} className="p-4 flex items-center justify-between hover:bg-theme-secondary/5 transition-colors group">
                      <div className="flex items-center space-x-4">
                        <div className={`w-10 h-10 rounded-xl border-2 border-theme-border flex items-center justify-center ${isIncoming ? 'bg-emerald-500' : 'bg-rose-500'} text-white shadow-theme-xs`}>
                          <i className={`${iconPrefix} ${isIncoming ? 'fa-arrow-up' : 'fa-arrow-down'}`}></i>
                        </div>
                        <div>
                          <p className="text-xs font-black text-theme-text">{t_item.description}</p>
                          <p className="text-[8px] font-bold text-theme-text/40 uppercase">
                            {t_item.category} • {new Date(t_item.date).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: '2-digit', month: 'short' })}
                            {t_item.lastModified && (
                              <span className="italic ml-1 opacity-70 normal-case" title={new Date(t_item.lastModified).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID')}>
                                (Edited)
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`text-xs font-black font-mono ${isIncoming ? 'text-emerald-600' : 'text-rose-500'}`}>
                          {isIncoming ? '+' : '-'}{formatCurrency(t_item.amount)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              {filteredTransactions.filter(t_item => t_item.accountId === selectedAccountForHistory.id || t_item.targetAccountId === selectedAccountForHistory.id).length === 0 && (
                <div className="p-10 text-center text-xs font-bold text-theme-text/40 uppercase italic">{t.dashboard.no_data}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedBudget && (
        <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-theme-card w-full max-w-lg rounded-[40px] p-0 border-2 border-theme-border shadow-theme-lg animate-in zoom-in-95 overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight text-theme-text">{t.dashboard.budget_detail}: {selectedBudget.label || selectedBudget.category}</h3>
                <p className="text-[10px] font-black uppercase text-theme-text/60">
                  {formatCurrency(budgetTransactions.reduce((s, t) => s + Number(t.amount), 0))} / {formatCurrency(selectedBudget.limit)}
                </p>
              </div>
              <button onClick={() => setSelectedBudget(null)} className="w-12 h-12 bg-theme-card border-2 border-theme-border rounded-2xl flex items-center justify-center shadow-theme-xs hover:bg-rose-500 hover:text-white transition-all text-theme-text">
                <i className={`${iconPrefix} fa-xmark text-xl`}></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y-2 divide-theme-border">
              {budgetTransactions.length > 0 ? budgetTransactions.map(t_item => {
                const acc = accounts.find(a => a.id === t_item.accountId);
                return (
                  <div key={t_item.id} className="p-4 flex items-center justify-between hover:bg-theme-secondary/5 transition-colors group">
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 rounded-xl border-2 border-theme-border flex items-center justify-center ${t_item.type === 'income' ? 'bg-emerald-400' : t_item.type === 'transfer' ? 'bg-amber-400' : 'bg-rose-500'} text-white shadow-theme-xs`}>
                        <i className={`${iconPrefix} ${t_item.type === 'income' ? 'fa-arrow-up' : t_item.type === 'transfer' ? 'fa-right-left' : 'fa-arrow-down'}`}></i>
                      </div>
                      <div className="truncate max-w-[150px] sm:max-w-[250px]">
                        <p className="text-xs font-black truncate mb-0.5 text-theme-text">{t_item.description}</p>
                        <div className="flex items-center space-x-2">
                          <span className="text-[8px] font-black bg-theme-bg border border-theme-border/20 px-1.5 py-0.5 rounded uppercase text-theme-text">{acc?.name || 'Rekening'}</span>
                          <span className="text-[8px] font-bold text-theme-text/40 uppercase tracking-tighter">
                            • {new Date(t_item.date).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID')}
                            {t_item.lastModified && (
                              <span className="italic ml-1 opacity-70 normal-case" title={new Date(t_item.lastModified).toLocaleString(t.language === 'en' ? 'en-US' : 'id-ID')}>
                                (Edited)
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-black font-mono ${t_item.type === 'income' ? 'text-emerald-600' : t_item.type === 'transfer' ? 'text-amber-600' : 'text-rose-500'}`}>
                        {t_item.type === 'income' ? '+' : '-'}{formatCurrency(t_item.amount)}
                      </p>
                    </div>
                  </div>
                );
              }) : (
                <div className="p-10 text-center text-xs font-bold text-theme-text/40 uppercase italic">{t.dashboard.no_budget_transactions}</div>
              )}
            </div>
            <div className="p-6 bg-theme-bg border-t-2 border-theme-border flex justify-center">
              <button 
                onClick={() => setSelectedBudget(null)} 
                className="px-8 py-3 bg-theme-card text-theme-text border-2 border-theme-border rounded-2xl font-black uppercase text-[10px] shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
              >
                {t.common.done}
              </button>
            </div>
          </div>
        </div>
      )}
      {showHelp && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowHelp(null)}>
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-theme-card border-2 border-theme-border rounded-2xl p-6 max-w-sm w-full shadow-theme-lg"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-accent-text border-2 border-theme-border shadow-theme-xs">
                <i className={`${iconPrefix} fa-book-open`}></i>
              </div>
              <h3 className="text-xl font-black uppercase italic tracking-tighter">
                {WIDGET_HELP[showHelp as keyof typeof WIDGET_HELP]?.title || 'Informasi Widget'}
              </h3>
            </div>
            <p className="text-xs font-bold leading-relaxed text-theme-text/70 mb-6">
              {WIDGET_HELP[showHelp as keyof typeof WIDGET_HELP]?.desc || 'Penjelasan widget belum tersedia.'}
            </p>
            <button 
              onClick={() => setShowHelp(null)}
              className="w-full py-3 bg-theme-bg border-2 border-theme-border rounded-xl font-black uppercase text-xs shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
            >
              Mengerti
            </button>
          </motion.div>
        </div>
      )}

      {showLedger && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto" onClick={() => setShowLedger(false)}>
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-theme-card border-2 border-theme-border rounded-[40px] max-w-4xl w-full shadow-theme-lg overflow-hidden my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-8 border-b-2 border-theme-border bg-theme-bg flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-theme-text flex items-center justify-center text-white border-2 border-theme-border shadow-theme-sm">
                  <i className={`${iconPrefix} fa-book text-xl`}></i>
                </div>
                <div>
                  <h3 className="text-2xl font-black uppercase italic tracking-tighter leading-none">
                    {t.language === 'en' ? 'Virtual General Ledger' : 'Buku Besar Virtual'}
                  </h3>
                  <p className="text-[10px] font-bold text-theme-text/40 uppercase tracking-widest mt-1">Double-Entry Journal Entries</p>
                </div>
              </div>
              <button 
                onClick={() => setShowLedger(false)}
                className="w-10 h-10 rounded-xl bg-theme-card border-2 border-theme-border flex items-center justify-center text-theme-text hover:bg-rose-50 hover:text-rose-500 transition-colors shadow-theme-xs"
              >
                <i className={`${iconPrefix} fa-xmark`}></i>
              </button>
            </div>

            <div className="p-0 max-h-[60vh] overflow-y-auto bg-theme-bg">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-theme-card z-10 border-b-2 border-theme-border">
                  <tr>
                    <th className="p-4 text-[10px] font-black uppercase text-theme-text/60 tracking-widest">Date</th>
                    <th className="p-4 text-[10px] font-black uppercase text-theme-text/60 tracking-widest">Description</th>
                    <th className="p-4 text-[10px] font-black uppercase text-theme-text/60 tracking-widest">Account (COA)</th>
                    <th className="p-4 text-[10px] font-black uppercase text-theme-text/60 tracking-widest text-right">Debit</th>
                    <th className="p-4 text-[10px] font-black uppercase text-theme-text/60 tracking-widest text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-theme-border/10">
                  {accountingService.generateJournalEntries(transactions, accounts, categories).map((entry, idx) => (
                    <React.Fragment key={idx}>
                      {/* Debit Row */}
                      <tr className="bg-theme-card/30">
                        <td className="p-4 text-[10px] font-mono font-bold text-theme-text/60" rowSpan={2}>
                          {new Date(entry.date).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: '2-digit', month: 'short' })}
                        </td>
                        <td className="p-4 text-[11px] font-bold text-theme-text" rowSpan={2}>
                          {entry.description}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-black text-theme-text">{entry.debit.account}</span>
                            <span className="text-[8px] font-mono font-bold text-theme-text/40 tracking-widest">{entry.debit.code}</span>
                          </div>
                        </td>
                        <td className="p-4 text-right text-[11px] font-black font-mono text-emerald-600">
                          {formatCurrency(entry.debit.amount)}
                        </td>
                        <td className="p-4 text-right text-[11px] font-black font-mono text-theme-text/20">-</td>
                      </tr>
                      {/* Credit Row */}
                      <tr className="bg-theme-card/30">
                        <td className="p-4 pl-8">
                          <div className="flex flex-col">
                            <span className="text-[11px] font-black text-theme-text/70 italic">{entry.credit.account}</span>
                            <span className="text-[8px] font-mono font-bold text-theme-text/30 tracking-widest">{entry.credit.code}</span>
                          </div>
                        </td>
                        <td className="p-4 text-right text-[11px] font-black font-mono text-theme-text/20">-</td>
                        <td className="p-4 text-right text-[11px] font-black font-mono text-rose-600">
                          {formatCurrency(entry.credit.amount)}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-8 bg-theme-card border-t-2 border-theme-border flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="flex flex-col gap-1">
                <p className="text-[10px] font-bold text-theme-text/40 uppercase tracking-widest max-w-md">
                  {t.language === 'en' 
                    ? 'Virtual double-entry ledger generated from transaction history.' 
                    : 'Buku besar virtual yang dihasilkan dari riwayat transaksi Anda.'}
                </p>
                {reconciliationResult && reconciliationResult.length > 0 && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg animate-in fade-in slide-in-from-bottom-2">
                    <p className="text-[8px] font-black uppercase text-rose-500">
                      Found {reconciliationResult.length} balance discrepancies!
                    </p>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleReconcileAll}
                  disabled={isReconciling}
                  className="px-6 py-3 bg-accent text-white border-2 border-theme-border rounded-2xl font-black uppercase text-[10px] shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all flex items-center gap-2"
                >
                  {isReconciling ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-check-double"></i>}
                  {t.language === 'en' ? 'Reconcile Balances' : 'Rekonsiliasi Saldo'}
                </button>
                <button 
                  onClick={() => setShowLedger(false)}
                  className="px-6 py-3 bg-theme-bg border-2 border-theme-border rounded-2xl font-black uppercase text-[10px] shadow-theme-sm active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
                >
                  {t.common.done}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default FinancialDashboard;
