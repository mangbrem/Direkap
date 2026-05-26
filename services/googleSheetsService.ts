
/// <reference types="vite/client" />

import { Transaction } from '../types';

import { auth } from './firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
const DB_FILE_NAME = 'direkapin_Database';

export const googleSheetsService = {
  initAuth: async (email: string | null, onSuccess: (token: string, userInfo: any) => void) => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/spreadsheets');
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.addScope('https://www.googleapis.com/auth/drive.appdata');
      
      if (email) {
        provider.setCustomParameters({ login_hint: email, prompt: 'consent' });
      } else {
        provider.setCustomParameters({ prompt: 'consent' });
      }

      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;

      if (token) {
         onSuccess(token, result.user);
      } else {
         alert("Gagal mendapatkan akses token dari Google.");
      }
    } catch(err: any) {
       console.error("Google Auth failed", err);
       alert("Google Auth Error: " + err.message);
    }
  },

  async getOrCreateDatabase(token: string, existingId?: string): Promise<string> {
    let spreadsheetId = existingId || '';

    // If we don't have an ID, search Drive for existing database file to prevent duplicates
    if (!spreadsheetId) {
      try {
        const query = `name='${DB_FILE_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
        const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          if (searchData.files && searchData.files.length > 0) {
            spreadsheetId = searchData.files[0].id;
            // console.log("Found existing spreadsheet via Drive API:", spreadsheetId);
          }
        }
      } catch (e) {
        console.warn("Drive API search failed, will create a new sheet.", e);
      }
    }

    if (!spreadsheetId) {
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          properties: { title: DB_FILE_NAME },
          sheets: [{ properties: { title: 'Transactions' } }]
        })
      });

      if (!createRes.ok) {
        const errorData = await createRes.json().catch(() => ({}));
        throw new Error(`Google Sheets Create Error (${createRes.status}): ${errorData.error?.message || createRes.statusText}`);
      }

      const createData = await createRes.json();
      spreadsheetId = createData.spreadsheetId;
    }

    const sheetMetaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(title))`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!sheetMetaRes.ok) {
      const errorData = await sheetMetaRes.json().catch(() => ({}));
      throw new Error(`Google Sheets Meta Error (${sheetMetaRes.status}): ${errorData.error?.message || sheetMetaRes.statusText}`);
    }

    const sheetMeta = await sheetMetaRes.json();
    const hasTransactionsTab = sheetMeta.sheets.some((s: any) => s.properties.title === 'Transactions');

    if (!hasTransactionsTab) {
      const addSheetRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: 'Transactions' } } }]
        })
      });

      if (!addSheetRes.ok) {
        const errorData = await addSheetRes.json().catch(() => ({}));
        throw new Error(`Google Sheets AddSheet Error (${addSheetRes.status}): ${errorData.error?.message || addSheetRes.statusText}`);
      }
    }

    const putRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A1:P1?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: [['ID', 'Date', 'Type', 'Amount', 'Category', 'Description', 'Account Name', 'Account ID', 'Target Account ID', 'Target Account Name', 'COA Debit', 'COA Credit', 'Debit Amount', 'Credit Amount', 'Accounting Logic', 'Last Modified']]
      })
    });

    if (!putRes.ok) {
      const errorData = await putRes.json().catch(() => ({}));
      throw new Error(`Google Sheets Header Error (${putRes.status}): ${errorData.error?.message || putRes.statusText}`);
    }

    return spreadsheetId;
  },

  async syncTransactions(token: string, spreadsheetId: string, transactions: Transaction[], accounts: any[], categories: any[] = []) {
    // 1. Clear existing data (except headers)
    const clearRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:O10000:clear`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!clearRes.ok) {
      const errorData = await clearRes.json().catch(() => ({}));
      throw new Error(`Sync Clear Error (${clearRes.status}): ${errorData.error?.message || clearRes.statusText}`);
    }

    // 2. Prepare values
    const values = transactions.map(t => {
      const acc = accounts.find(a => a.id === t.accountId);
      const targetAcc = accounts.find(a => a.id === t.targetAccountId);
      const cat = categories.find(c => c.name === t.category);
      
      let coaDebit = '';
      let coaCredit = '';
      let logicNote = '';
      let debitAmt = 0;
      let creditAmt = 0;

      if (t.type === 'income') {
        coaDebit = acc?.coaCode || '';
        coaCredit = cat?.coaCode || '';
        logicNote = 'Increase Asset, Increase Equity/Revenue';
        debitAmt = t.amount;
        creditAmt = t.amount;
      } else if (t.type === 'expense') {
        coaDebit = cat?.coaCode || '';
        coaCredit = acc?.coaCode || '';
        logicNote = 'Decrease Equity/Increase Expense, Decrease Asset';
        debitAmt = t.amount;
        creditAmt = t.amount;
      } else if (t.type === 'transfer') {
        coaDebit = targetAcc?.coaCode || '';
        coaCredit = acc?.coaCode || '';
        logicNote = 'Increase Target Asset, Decrease Source Asset';
        debitAmt = t.amount;
        creditAmt = t.amount;
      }

      let targetAccountIdStr = (t.targetAccountId && typeof t.targetAccountId === 'string') ? t.targetAccountId : '';
      let targetAccountNameStr = (targetAcc?.name && typeof targetAcc?.name === 'string') ? targetAcc?.name : '';

      // Final check: ensure every value is a simple primitive for Sheets API
      const sanitize = (v: any) => {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object') return ''; // Safety against FieldValues
        return v;
      };

      return [
        sanitize(t.id), 
        sanitize(t.date), 
        sanitize(t.type), 
        sanitize(t.amount), 
        sanitize(t.category), 
        sanitize(t.description), 
        sanitize(acc?.name || 'Rekening'), 
        sanitize(t.accountId), 
        sanitize(targetAccountIdStr),
        sanitize(targetAccountNameStr),
        sanitize(coaDebit),
        sanitize(coaCredit),
        sanitize(debitAmt),
        sanitize(creditAmt),
        sanitize(logicNote),
        sanitize(t.lastModified || t.date || new Date().toISOString())
      ];
    });

    if (values.length === 0) return;

    // 3. Append all
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:append?valueInputOption=USER_ENTERED`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values })
    });
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || res.statusText || res.status;
      throw new Error(`Sync Append Error (${res.status}): ${errorMsg}`);
    }
  },

  async syncAccountingReport(token: string, spreadsheetId: string, report: any, ledger: any[]) {
    // 1. Check if 'Accounting' sheet exists, create if not
    const sheetMetaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(title))`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const sheetMeta = await sheetMetaRes.json();
    const hasAccountingTab = sheetMeta.sheets.some((s: any) => s.properties.title === 'Accounting');

    if (!hasAccountingTab) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: 'Accounting' } } }]
        })
      });
    }

    // 2. Prepare Accounting Data
    const values = [
      ['PROFESSIONAL ACCOUNTING REPORT', '', '', '', ''],
      ['Generated on:', new Date().toLocaleString(), '', '', ''],
      [],
      ['BALANCE SHEET', '', '', '', ''],
      ['Category', 'Account', 'Amount', '', ''],
      ...report.balanceSheet.assets.current.map((a: any) => ['Current Asset', a.name, a.balance, '', '']),
      ...report.balanceSheet.assets.investment.map((a: any) => ['Investment Asset', a.name, a.balance, '', '']),
      ['TOTAL ASSETS', '', report.balanceSheet.assets.total, '', ''],
      ['TOTAL LIABILITIES', '', report.balanceSheet.liabilities.total, '', ''],
      ['EQUITY (NET WORTH)', '', report.balanceSheet.equity, '', ''],
      [],
      ['INCOME STATEMENT', '', '', '', ''],
      ['Revenue', report.incomeStatement.revenue, '', '', ''],
      ['Gross Profit', report.incomeStatement.grossProfit, '', '', ''],
      ['Operating Expenses', -report.incomeStatement.operatingExpenses, '', '', ''],
      ['NET INCOME', report.incomeStatement.netIncome, '', '', ''],
      [],
      ['CASH FLOW', '', '', '', ''],
      ['Operating Activities', report.cashFlow.operating, '', '', ''],
      ['Investing Activities', report.cashFlow.investing, '', '', ''],
      ['Financing Activities', report.cashFlow.financing, '', '', ''],
      ['NET CASH FLOW', report.cashFlow.netCashFlow, '', '', ''],
      [],
      ['GENERAL LEDGER (JOURNAL ENTRIES)', '', '', '', ''],
      ['Date', 'Description', 'Account', 'COA Code', 'Debit', 'Credit'],
      ...ledger.flatMap(entry => [
        [entry.date, entry.description, entry.debit.account, entry.debit.code, entry.debit.amount, 0],
        ['', '', entry.credit.account, entry.credit.code, 0, entry.credit.amount]
      ])
    ];

    // 3. Update Sheet
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Accounting!A1:clear`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Accounting!A1?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values })
    });
  },

  async fetchAll(token: string, spreadsheetId: string): Promise<Transaction[]> {
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:Z10000`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!res.ok) {
      if (res.status === 404) throw new Error("Range not found (404)");
      const errorData = await res.json().catch(() => ({}));
      throw new Error(`Fetch Error (${res.status}): ${errorData.error?.message || res.statusText}`);
    }
    
    const data = await res.json();
    if (!data.values) return [];

    return data.values.map((row: any) => ({
      _rawId: row[0],
      id: row[0] || crypto.randomUUID(),
      date: row[1] || new Date().toISOString(),
      type: row[2] as 'income' | 'expense' | 'transfer',
      amount: parseFloat(row[3]) || 0,
      category: row[4] || 'Lainnya',
      description: row[5] || '',
      accountName: row[6] || '',
      accountId: row[7] || '',
      targetAccountId: row[8] || '',
      lastModified: row[15] || row[1] // fallback to date if no modified time
    }));
  },

  async syncFullData(token: string, spreadsheetId: string, fullData: { accounts: any[], budgets: any[], recurring: any[], categories: any[] }) {
    // 1. Ensure sheets exist
    const sheetMetaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(title))`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const sheetMeta = await sheetMetaRes.json();
    const existingTitles = sheetMeta.sheets.map((s: any) => s.properties.title);
    
    const requiredSheets = ['Accounts', 'Budgets', 'Recurring', 'Categories'];
    const requests: any[] = [];
    
    for (const title of requiredSheets) {
      if (!existingTitles.includes(title)) {
        requests.push({ addSheet: { properties: { title } } });
      }
    }
    
    if (requests.length > 0) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests })
      });
    }

    // accounts
    const accValues = [
      ['ID', 'Name', 'Type', 'Balance', 'Calculated Balance', 'COA Code', 'Created At', 'Debt Metadata (JSON)'],
      ...fullData.accounts.map((a, i) => {
         const row = i + 2; // +1 for header, +1 because 0-index
         // Formula based on 'Amount' column (which is now column D, while H is Source ID, I is Target ID, C is Type)
         const formula = `=SUMIFS(Transactions!D:D, Transactions!H:H, A${row}, Transactions!C:C, "income") - SUMIFS(Transactions!D:D, Transactions!H:H, A${row}, Transactions!C:C, "expense") - SUMIFS(Transactions!D:D, Transactions!H:H, A${row}, Transactions!C:C, "transfer") + SUMIFS(Transactions!D:D, Transactions!I:I, A${row}, Transactions!C:C, "transfer")`;
         return [a.id, a.name, a.type, a.balance, formula, a.coaCode || '', a.createdAt || '', a.debtMetadata ? JSON.stringify(a.debtMetadata) : ''];
      })
    ];
    // budgets
    const budValues = [
      ['ID', 'Category', 'Limit', 'Reset Period', 'Group ID'],
      ...fullData.budgets.map(b => [b.id, b.category, b.limit, b.resetPeriod || 'monthly', b.groupId || ''])
    ];
    // recurring
    const recValues = [
      ['ID', 'Description', 'Amount', 'Type', 'Category', 'Frequency', 'Next Date', 'Status'],
      ...fullData.recurring.map(r => [r.id, r.description, r.amount, r.type, r.category, r.frequency, r.nextExecutionDate || '', r.status || ''])
    ];
    // categories
    const catValues = [
      ['ID', 'Name', 'Type', 'COA Code', 'Parent ID', 'Sub Categories'],
      ...fullData.categories.map(c => [c.id, c.name, c.type, c.coaCode || '', c.parentId || '', Array.isArray(c.subCategories) ? c.subCategories.join(', ') : ''])
    ];

    const data = [
      { range: 'Accounts!A1', values: accValues },
      { range: 'Budgets!A1', values: budValues },
      { range: 'Recurring!A1', values: recValues },
      { range: 'Categories!A1', values: catValues }
    ];

    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data
      })
    });
  },

  exportToCSV: (transactions: Transaction[], accounts: any[], categories: any[] = []) => {
    const headers = ['ID', 'Tanggal', 'Tipe', 'Nominal', 'Kategori', 'Keterangan', 'Akun Asal', 'ID Akun Asal', 'Akun Tujuan', 'ID Akun Tujuan', 'COA Debit', 'COA Kredit', 'Label Akuntansi'];
    const rows = transactions.map(t => {
      const acc = accounts.find(a => a.id === t.accountId);
      const targetAcc = accounts.find(a => a.id === t.targetAccountId);
      const cat = categories.find(c => c.name === t.category);
      
      let coaDebit = ''; let coaCredit = ''; let logicNote = '';
      if (t.type === 'income') { coaDebit = acc?.coaCode || ''; coaCredit = cat?.coaCode || ''; logicNote = 'Income'; }
      else if (t.type === 'expense') { coaDebit = cat?.coaCode || ''; coaCredit = acc?.coaCode || ''; logicNote = 'Expense'; }
      else if (t.type === 'transfer') { coaDebit = targetAcc?.coaCode || ''; coaCredit = acc?.coaCode || ''; logicNote = 'Transfer'; }

      let targetAccountIdStr = typeof t.targetAccountId === 'string' ? t.targetAccountId : '';
      let targetAccountNameStr = typeof targetAcc?.name === 'string' ? targetAcc?.name : '';

      return [
        t.id,
        new Date(t.date).toLocaleString('id-ID'),
        t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer',
        t.amount,
        t.category,
        t.description,
        acc?.name || 'Akun Tidak Diketahui',
        t.accountId,
        targetAccountNameStr,
        targetAccountIdStr,
        coaDebit,
        coaCredit,
        logicNote
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `direkapin_transaksi_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  exportAuditLogsToCSV: (logs: any[]) => {
    const headers = ['ID', 'Timestamp', 'Action', 'Entity Type', 'Entity ID', 'Description', 'Old Value', 'New Value'];
    const rows = logs.map(l => [
      l.id,
      new Date(l.timestamp).toLocaleString('id-ID'),
      l.action,
      l.entityType,
      l.entityId,
      l.description,
      l.oldValue ? JSON.stringify(l.oldValue) : '',
      l.newValue ? JSON.stringify(l.newValue) : ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `direkapin_audit_log_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
