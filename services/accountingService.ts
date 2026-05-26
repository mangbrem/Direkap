
import { Transaction, Account, Category, ProfessionalAccounting, BalanceSheet, IncomeStatement, CashFlowStatement, FinancialMetrics, MonthlyReport } from '../types';
import * as XLSX from 'xlsx';

export const accountingService = {
  /**
   * Maps a category name to a standard accounting code (COA)
   */
  getCOACode: (categoryName: string, type: 'income' | 'expense' | 'transfer', categories?: any[]): string => {
    if (categories) {
      const match = categories.find(c => c.name === categoryName && c.type === type);
      if (match && match.coaCode) return match.coaCode;
    }
    
    if (type === 'income') {
      if (['Gaji', 'Bonus & THR', 'Komisi', 'Pekerjaan'].includes(categoryName)) return '4100';
      if (['Bisnis & Sampingan', 'Penjualan Produk', 'Jasa / Freelance'].includes(categoryName)) return '4110';
      if (['Investasi', 'Dividen', 'Bunga Bank'].includes(categoryName)) return '4200';
      return '4100'; // Default Income
    } else if (type === 'expense') {
      if (['Makan & Minum', 'Transportasi', 'Belanja', 'Personal & Perawatan'].includes(categoryName)) return '5100';
      if (['Kesehatan', 'Pendidikan', 'Keluarga & Anak'].includes(categoryName)) return '5200';
      if (['Hiburan', 'Peliharaan'].includes(categoryName)) return '5300';
      if (['Tagihan & Utilitas', 'Sewa'].includes(categoryName)) return '5400';
      if (['Cicilan & Hutang'].includes(categoryName)) return '5500';
      if (['Asuransi & Pajak', 'Sosial & Donasi'].includes(categoryName)) return '5600';
      return '5100'; // Default Expense
    }
    return '0000';
  },

  generateProfessionalReport: (transactions: Transaction[], accounts: Account[]): ProfessionalAccounting => {
    // 1. Balance Sheet
    const currentAssets = accounts.filter(a => ['cash', 'bank', 'ewallet', 'savings'].includes(a.type));
    const investmentAssets = accounts.filter(a => a.type === 'investment');
    const liabilities = accounts.filter(a => a.type === 'liability');

    const totalCurrentAssets = currentAssets.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    const totalInvestmentAssets = investmentAssets.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    const totalLiabilities = liabilities.reduce((s, a) => s + (Number(a.balance) || 0), 0);

    const balanceSheet: BalanceSheet = {
      assets: {
        current: currentAssets.map(a => ({ name: a.name, balance: Number(a.balance) })),
        investment: investmentAssets.map(a => ({ name: a.name, balance: Number(a.balance) })),
        total: totalCurrentAssets + totalInvestmentAssets
      },
      liabilities: {
        current: liabilities.map(a => ({ name: a.name, balance: Number(a.balance) })),
        total: totalLiabilities
      },
      equity: (totalCurrentAssets + totalInvestmentAssets) + totalLiabilities // Liabilities are usually stored as negative or subtracted
    };

    // 2. Income Statement (P&L)
    let revenue = 0;
    let expenses = 0;
    let operatingExpenses = 0;

    transactions.forEach(t => {
      const amount = Math.abs(Number(t.amount) || 0);
      if (t.type === 'income') {
        revenue += amount;
      } else if (t.type === 'expense') {
        expenses += amount;
        // In personal finance, most expenses are operating expenses
        operatingExpenses += amount;
      }
    });

    const incomeStatement: IncomeStatement = {
      revenue,
      expenses,
      grossProfit: revenue, // For personal finance, COGS is usually 0
      operatingExpenses,
      netIncome: revenue - expenses
    };

    // 3. Cash Flow Statement
    let operatingCF = 0;
    let investingCF = 0;
    let financingCF = 0;

    transactions.forEach(t => {
      const amount = Math.abs(Number(t.amount) || 0);
      const acc = accounts.find(a => a.id === t.accountId);
      
      if (t.type === 'income') {
        if (acc?.type === 'investment') investingCF += amount;
        else if (acc?.type === 'liability') financingCF += amount;
        else operatingCF += amount;
      } else if (t.type === 'expense') {
        if (acc?.type === 'investment') investingCF -= amount;
        else if (acc?.type === 'liability') financingCF -= amount;
        else operatingCF -= amount;
      }
      // Transfers don't affect net cash flow unless between different categories of accounts
    });

    const cashFlow: CashFlowStatement = {
      operating: operatingCF,
      investing: investingCF,
      financing: financingCF,
      netCashFlow: operatingCF + investingCF + financingCF
    };

    // 4. Financial Metrics
    const burnRate = expenses; // Monthly burn rate
    const liquidityRatio = burnRate > 0 ? totalCurrentAssets / burnRate : 0;
    
    const metrics: FinancialMetrics = {
      savingsRate: revenue > 0 ? ((revenue - expenses) / revenue) * 100 : 0,
      debtToIncomeRatio: revenue > 0 ? (Math.abs(totalLiabilities) / revenue) * 100 : 0,
      liquidityRatio,
      burnRate,
      runway: liquidityRatio
    };

    return {
      balanceSheet,
      incomeStatement,
      cashFlow,
      metrics
    };
  },

  /**
   * Generates a virtual general ledger (journal entries) from transactions
   */
  generateJournalEntries: (transactions: Transaction[], accounts: Account[], categories?: any[]): Array<{
    date: string;
    description: string;
    debit: { account: string, code: string, amount: number };
    credit: { account: string, code: string, amount: number };
  }> => {
    return transactions.map(t => {
      const amount = Math.abs(Number(t.amount) || 0);
      const acc = accounts.find(a => a.id === t.accountId);
      const targetAcc = t.targetAccountId ? accounts.find(a => a.id === t.targetAccountId) : null;

      const accCode = acc?.coaCode || (acc?.type === 'investment' ? '1200' : '1100');
      const targetAccCode = targetAcc?.coaCode || (targetAcc?.type === 'investment' ? '1200' : '1100');

      if (t.type === 'income') {
        // Debit: Asset (Bank/Cash)
        // Credit: Revenue
        return {
          date: t.date,
          description: t.description || t.category,
          debit: { 
            account: acc?.name || 'Unknown Asset', 
            code: accCode, 
            amount 
          },
          credit: { 
            account: t.category, 
            code: accountingService.getCOACode(t.category, 'income', categories), 
            amount 
          }
        };
      } else if (t.type === 'expense') {
        // Debit: Expense
        // Credit: Asset (Bank/Cash)
        return {
          date: t.date,
          description: t.description || t.category,
          debit: { 
            account: t.category, 
            code: accountingService.getCOACode(t.category, 'expense', categories), 
            amount 
          },
          credit: { 
            account: acc?.name || 'Unknown Asset', 
            code: accCode, 
            amount 
          }
        };
      } else {
        // Transfer
        // Debit: Target Asset
        // Credit: Source Asset
        return {
          date: t.date,
          description: t.description || t.category,
          debit: { 
            account: targetAcc?.name || 'Target Account', 
            code: targetAccCode, 
            amount 
          },
          credit: { 
            account: acc?.name || 'Source Account', 
            code: accCode, 
            amount 
          }
        };
      }
    });
  },

  /**
   * Exports professional accounting reports to an Excel file
   */
  exportToExcel: (report: ProfessionalAccounting, transactions: Transaction[], accounts: Account[], t: any, monthlyReport?: MonthlyReport, categories?: any[]) => {
    const wb = XLSX.utils.book_new();

    // 1. Balance Sheet Sheet
    const bsData = [
      [t.dashboard.balance_sheet.toUpperCase()],
      [],
      [t.dashboard.assets.toUpperCase(), '', ''],
      ['Category', 'Account', 'Amount'],
      ...report.balanceSheet.assets.current.map(a => ['Current Asset', a.name, a.balance]),
      ...report.balanceSheet.assets.investment.map(a => ['Investment Asset', a.name, a.balance]),
      ['TOTAL ASSETS', '', report.balanceSheet.assets.total],
      [],
      [t.dashboard.liabilities_label.toUpperCase(), '', ''],
      ['Category', 'Account', 'Amount'],
      ...report.balanceSheet.liabilities.current.map(a => ['Liability', a.name, a.balance]),
      ['TOTAL LIABILITIES', '', report.balanceSheet.liabilities.total],
      [],
      [t.dashboard.equity_label.toUpperCase(), '', ''],
      ['Net Worth / Equity', '', report.balanceSheet.equity],
    ];
    const bsSheet = XLSX.utils.aoa_to_sheet(bsData);
    XLSX.utils.book_append_sheet(wb, bsSheet, "Balance Sheet");

    // 2. Income Statement Sheet
    const isData = [
      [t.dashboard.income_statement.toUpperCase()],
      [],
      ['Revenue', report.incomeStatement.revenue],
      ['Gross Profit', report.incomeStatement.grossProfit],
      ['Operating Expenses', -report.incomeStatement.operatingExpenses],
      ['NET INCOME', report.incomeStatement.netIncome],
    ];
    const isSheet = XLSX.utils.aoa_to_sheet(isData);
    XLSX.utils.book_append_sheet(wb, isSheet, "Income Statement");

    // 3. Cash Flow Sheet
    const cfData = [
      [t.dashboard.cash_flow.toUpperCase()],
      [],
      ['Operating Activities', report.cashFlow.operating],
      ['Investing Activities', report.cashFlow.investing],
      ['Financing Activities', report.cashFlow.financing],
      ['NET CASH FLOW', report.cashFlow.netCashFlow],
    ];
    const cfSheet = XLSX.utils.aoa_to_sheet(cfData);
    XLSX.utils.book_append_sheet(wb, cfSheet, "Cash Flow");

    // 4. General Ledger (Journal Entries)
    const ledger = accountingService.generateJournalEntries(transactions, accounts, categories);
    const ledgerData = [
      ['DATE', 'DESCRIPTION', 'ACCOUNT', 'COA CODE', 'DEBIT', 'CREDIT'],
      ...ledger.flatMap(entry => [
        [entry.date, entry.description, entry.debit.account, entry.debit.code, entry.debit.amount, 0],
        ['', '', entry.credit.account, entry.credit.code, 0, entry.credit.amount],
        [] // empty row between entries
      ])
    ];
    const ledgerSheet = XLSX.utils.aoa_to_sheet(ledgerData);
    XLSX.utils.book_append_sheet(wb, ledgerSheet, "General Ledger");

    // 5. Financial Metrics
    const metricsData = [
      ['FINANCIAL METRICS & HEALTH'],
      [],
      ['Savings Rate', `${report.metrics.savingsRate.toFixed(2)}%`],
      ['Debt-to-Income Ratio', `${report.metrics.debtToIncomeRatio.toFixed(2)}%`],
      ['Liquidity Ratio', `${report.metrics.liquidityRatio.toFixed(2)}x`],
      ['Burn Rate', report.metrics.burnRate],
      ['Runway (Months)', report.metrics.runway.toFixed(2)],
    ];
    const metricsSheet = XLSX.utils.aoa_to_sheet(metricsData);
    XLSX.utils.book_append_sheet(wb, metricsSheet, "Metrics");

    // 6. AI Analysis & Insights (If available)
    if (monthlyReport) {
      const aiData = [
        ['AI FINANCIAL ANALYSIS & INSIGHTS'],
        [],
        ['Health Score', `${monthlyReport.healthScore}/100`],
        ['Insights', monthlyReport.insights],
        [],
        ['RECURRING PATTERNS'],
        ...(monthlyReport.recurringPatterns?.map(p => [p]) || [['None identified']]),
        [],
        ['INVESTMENT ADVICE'],
        ...(monthlyReport.investmentAdvice?.map(a => [a]) || [['None available']]),
        [],
        ['DAILY/WEEKLY AVERAGES'],
        ['Daily Avg Income', monthlyReport.dailyAverageIncome],
        ['Weekly Avg Income', monthlyReport.weeklyAverageIncome],
        ['Daily Avg Expense', monthlyReport.dailyAverageExpense],
        ['Weekly Avg Expense', monthlyReport.weeklyAverageExpense],
      ];
      const aiSheet = XLSX.utils.aoa_to_sheet(aiData);
      XLSX.utils.book_append_sheet(wb, aiSheet, "AI Analysis");
    }

    // Save File
    XLSX.writeFile(wb, `Professional_Accounting_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }
};
