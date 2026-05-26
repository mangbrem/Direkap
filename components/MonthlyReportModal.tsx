import React, { useRef, useMemo, useState } from 'react';
import { MonthlyReport, Transaction, Account } from '../types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { accountingService } from '../services/accountingService';
import { googleSheetsService } from '../services/googleSheetsService';

interface MonthlyReportModalProps {
  report: MonthlyReport;
  t: any;
  formatCurrency: (val: number) => string;
  onClose: () => void;
  iconPrefix?: string;
  subscriptionTier?: 'free' | 'pro';
  onUpgrade?: () => void;
  transactions: Transaction[];
  accounts: Account[];
  googleAccessToken?: string | null;
  spreadsheetId?: string | null;
  onCloseMonth?: (year: number, month: number) => Promise<void>;
  closedPeriods?: Record<string, boolean>;
  budgets?: any[];
  categories?: any[];
}

const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({ 
  report: initialReport, t, formatCurrency, onClose, iconPrefix = 'fa-solid', 
  subscriptionTier = 'free', onUpgrade,
  transactions, accounts, googleAccessToken, spreadsheetId,
  onCloseMonth, closedPeriods = {}, budgets = [], categories = []
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [report, setReport] = useState<MonthlyReport>(initialReport);
  const [isClosing, setIsClosing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const isLocked = useMemo(() => {
    if (!report.month || !report.month.includes('-')) return false;
    return !!closedPeriods[report.month];
  }, [report.month, closedPeriods]);

  const historyPeriods = useMemo(() => {
    const periods = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long', year: 'numeric' });
      periods.push({ id, label, date: d });
    }
    return periods;
  }, [t.language]);

  const handleSwitchPeriod = (periodId: string) => {
    const [year, month] = periodId.split('-').map(Number);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    
    // We need to re-generate the report. 
    // Since we don't want to import financeService here to avoid circular or heavy dep if not needed,
    // we can either pass it or just do the calculation here.
    // Actually, App.tsx already has the logic.
    
    // Better: Add a prop `onSwitchPeriod` that App.tsx handles? 
    // Or just re-calculate here since we have transactions and accounts.
    
    const filtered = transactions ? transactions.filter(t => {
      const d = new Date(t.date);
      return d >= start && d <= end;
    }) : [];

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
    const futureTransactions = transactions ? transactions.filter(t => new Date(t.date).getTime() > end.getTime()) : [];
    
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

    const budgetUsage = Array.isArray(budgets) ? budgets.map(b => {
      const spent = categoryBreakdown[b.category] || 0;
      return {
        category: b.category,
        limit: b.limit,
        spent,
        percentage: b.limit > 0 ? (spent / b.limit) * 100 : 0
      };
    }) : [];

    // Simple health score (simplified version of financeService)
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
    const healthScore = Math.max(0, Math.min(100, Math.round(savingsRate + 50))); 

    const newReport: MonthlyReport = {
      month: periodId,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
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
      insights: totalExpenses > totalIncome ? "Pengeluaran melebihi pemasukan." : "Keuangan terkendali.",
      tips: ["Review pengeluaran Anda."],
      budgetUsage,
      topExpense: topExpense ? { description: topExpense.description, amount: Number(topExpense.amount), category: topExpense.category } : undefined,
      topIncome: topIncome ? { description: topIncome.description, amount: Number(topIncome.amount), category: topIncome.category } : undefined,
    };

    setReport(newReport);
  };

  const periodLabel = useMemo(() => {
    const sDate = report.startDate ? new Date(report.startDate) : null;
    const eDate = report.endDate ? new Date(report.endDate) : null;

    if (sDate && eDate && !isNaN(sDate.getTime()) && !isNaN(eDate.getTime())) {
       const isFullMonth = sDate.getDate() === 1 && eDate.getDate() >= 28 && sDate.getMonth() === eDate.getMonth() && sDate.getFullYear() === eDate.getFullYear();
       if (isFullMonth) {
          return sDate.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long', year: 'numeric' });
       }
       const format = (d: Date) => d.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short' });
       return `${format(sDate)} - ${format(eDate)} ${eDate.getFullYear()}`;
    }

    if (report.month && report.month.includes('|')) {
      const [start, end] = report.month.split('|');
      const dStart = new Date(start);
      const dEnd = new Date(end);
      if (!isNaN(dStart.getTime()) && !isNaN(dEnd.getTime())) {
        const format = (d: Date) => d.toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'short' });
        return `${format(dStart)} - ${format(dEnd)} ${dEnd.getFullYear()}`;
      }
    }

    if (report.month && report.month.includes('-')) {
      const parts = report.month.split('-');
      if (parts.length >= 2) {
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]);
        if (!isNaN(year) && !isNaN(month)) {
          return new Date(year, month - 1).toLocaleDateString(t.language === 'en' ? 'en-US' : 'id-ID', { month: 'long', year: 'numeric' });
        }
      }
    }
    
    return t.language === 'en' ? 'Custom Period' : 'Periode Kustom';
  }, [report, t.language]);

  const savingsRate = useMemo(() => {
    if (report.summary.totalIncome <= 0) return 0;
    const diff = report.summary.totalIncome - report.summary.totalExpenses;
    return (diff / report.summary.totalIncome) * 100;
  }, [report.summary]);

  const sortedExpenses = useMemo(() => {
    return (Object.entries(report.summary.categoryBreakdown) as [string, number][])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [report.summary.categoryBreakdown]);

  const shareRef = useRef<HTMLDivElement>(null);

  const handleShare = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    if (!shareRef.current) return;
    setIsSharing(true);
    try {
      const canvas = await html2canvas(shareRef.current, {
        scale: 2,
        backgroundColor: null,
        logging: false,
        useCORS: true
      });
      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `direkapin_report_${periodLabel.replace(/\s/g, '_')}.png`;
      link.click();
    } catch (err) {
      console.error('Share error:', err);
    } finally {
      setIsSharing(false);
    }
  };

  const handleCloseMonth = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }

    if (isLocked) {
      alert(t.report.period_closed);
      return;
    }

    if (!report.month || report.month.includes('|')) {
      alert(t.language === 'en' ? 'Closing is only available for monthly periods.' : 'Penutupan hanya tersedia untuk periode bulanan.');
      return;
    }

    const [year, month] = report.month.split('-').map(Number);
    
    const confirmed = window.confirm(t.language === 'en' 
      ? `Are you sure you want to close ${periodLabel}? This will prevent any further transaction changes for this period.` 
      : `Apakah Anda yakin ingin menutup periode ${periodLabel}? Anda tidak akan bisa mengubah atau menambah transaksi lagi di periode ini.`);
    
    if (!confirmed) return;

    setIsClosing(true);
    try {
      await onCloseMonth?.(year, month);
      alert(t.language === 'en' ? 'Month closed successfully!' : 'Periode berhasil ditutup!');
    } catch (err) {
      console.error('Close error:', err);
      alert(t.language === 'en' ? 'Failed to close month.' : 'Gagal menutup periode.');
    } finally {
      setIsClosing(false);
    }
  };

  const getFilteredTransactions = () => {
    if (!transactions) return [];
    if (!report.startDate || !report.endDate) return transactions;
    const start = new Date(report.startDate).getTime();
    const end = new Date(report.endDate).getTime();
    return transactions.filter(t => {
      const d = new Date(t.date).getTime();
      return d >= start && d <= end;
    });
  };

  const handleDownloadExcel = () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    
    const filteredTx = getFilteredTransactions();
    // Generate professional report data if not present, but use filtered matching the report!
    const profReport = report.summary.accounting || accountingService.generateProfessionalReport(filteredTx, accounts);
    
    accountingService.exportToExcel(profReport, filteredTx, accounts, t, report, categories);
  };

  const handleSyncToSheets = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }

    if (!googleAccessToken || !spreadsheetId) {
      alert(t.language === 'en' ? 'Please connect Google Sheets in Settings first.' : 'Silakan hubungkan Google Sheets di Pengaturan terlebih dahulu.');
      return;
    }

    setIsSyncing(true);
    try {
      const filteredTx = getFilteredTransactions();
      const profReport = report.summary.accounting || accountingService.generateProfessionalReport(filteredTx, accounts);
      const ledger = accountingService.generateJournalEntries(filteredTx, accounts);
      await googleSheetsService.syncAccountingReport(
        googleAccessToken,
        spreadsheetId,
        profReport,
        ledger
      );
      alert(t.language === 'en' ? 'Accounting report synced successfully!' : 'Laporan akuntansi berhasil disinkronkan!');
    } catch (err) {
      console.error('Sync error:', err);
      alert(t.language === 'en' ? 'Failed to sync report.' : 'Gagal menyinkronkan laporan.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePrint = (e: React.MouseEvent) => {
    e.preventDefault();
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (subscriptionTier === 'free') {
      onUpgrade?.();
      return;
    }
    if (!printRef.current) return;
    setIsSharing(true);
    try {
      const canvas = await html2canvas(printRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      // Handle multi-page if needed, but for now simple one page
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Laporan_Keuangan_${periodLabel.replace(/\s/g, '_')}.pdf`);
    } catch (err) {
      console.error('PDF error:', err);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-theme-bg/98 backdrop-blur-md z-[200] flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200 print:bg-white print:p-0 print:static print:z-auto print:block">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; margin: 0 !important; padding: 0 !important; }
          .print-container { 
            width: 100% !important; 
            max-width: none !important; 
            height: auto !important; 
            border: none !important; 
            box-shadow: none !important; 
            margin: 0 !important; 
            padding: 20mm !important;
            display: block !important;
          }
          .custom-scrollbar { overflow: visible !important; }
          @page { margin: 0; size: auto; }
        }
      `}} />
      <div className="bg-theme-card w-full max-w-3xl h-full sm:h-auto sm:max-h-[95vh] sm:rounded-[2.5rem] shadow-theme-lg overflow-hidden flex flex-col border-2 border-theme-border print-container print:border-0 print:shadow-none print:w-full print:max-w-none print:h-auto print:rounded-none print:static">
        
        <div className="p-4 sm:p-6 border-b-2 border-theme-border flex flex-col sm:flex-row justify-between items-center bg-accent text-accent-text sticky top-0 z-10 no-print gap-4 sm:gap-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto overflow-hidden">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center text-accent shrink-0">
                <i className={`${iconPrefix} fa-file-invoice-dollar text-xl sm:text-2xl`}></i>
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight leading-none truncate">{t.report.title}</h2>
                <div className="flex items-center gap-2 mt-1 min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black uppercase opacity-80 truncate">{t.report.period}: {periodLabel}</p>
                  {isLocked && (
                    <span className="shrink-0 px-2 py-0.5 bg-rose-500 text-white text-[7px] sm:text-[8px] font-black rounded uppercase flex items-center gap-1 shadow-theme-xs border border-white/20 animate-in zoom-in duration-300">
                      <i className="fa-solid fa-lock"></i> {t.report.locked}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* History Selector */}
            {!initialReport.month.includes('|') && (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <select 
                    value={report.month}
                    onChange={(e) => handleSwitchPeriod(e.target.value)}
                    className="appearance-none bg-theme-card text-theme-text border-2 border-theme-border rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-xs font-black uppercase shadow-theme-xs outline-none focus:ring-2 focus:ring-white/20 transition-all cursor-pointer pr-10"
                    style={{ 
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23${t.themeId === 'dark' ? 'ffffff' : '000000'}'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='3' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, 
                      backgroundRepeat: 'no-repeat', 
                      backgroundPosition: 'right 10px center', 
                      backgroundSize: '12px' 
                    }}
                  >
                    {historyPeriods.map(p => (
                      <option key={p.id} value={p.id} className="bg-theme-card text-theme-text">
                        {p.label} {closedPeriods[p.id] ? '🔒' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
          
          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto space-x-2">
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <button 
                onClick={handleShare} 
                disabled={isSharing} 
                className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${subscriptionTier === 'pro' ? 'bg-theme-secondary text-theme-text' : 'bg-theme-bg text-theme-text opacity-50'}`}
                title="Share as Image"
              >
                {isSharing ? <i className={`${iconPrefix} fa-spinner fa-spin text-xs sm:text-base`}></i> : <i className={`${iconPrefix} ${subscriptionTier === 'pro' ? 'fa-share-nodes' : 'fa-lock'} text-xs sm:text-base`}></i>}
              </button>
              <button 
                onClick={handleDownloadExcel} 
                className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${subscriptionTier === 'pro' ? 'bg-emerald-500 text-white' : 'bg-theme-secondary text-theme-text opacity-50'}`}
                title="Download Excel"
              >
                <i className={`${iconPrefix} ${subscriptionTier === 'pro' ? 'fa-file-excel' : 'fa-lock'} text-xs sm:text-base`}></i>
              </button>
              {googleAccessToken && spreadsheetId && (
                <button 
                  onClick={handleSyncToSheets} 
                  disabled={isSyncing}
                  className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${subscriptionTier === 'pro' ? 'bg-blue-500 text-white' : 'bg-theme-secondary text-theme-text opacity-50'}`}
                  title="Sync to Google Sheets"
                >
                  {isSyncing ? <i className={`${iconPrefix} fa-spinner fa-spin text-xs sm:text-base`}></i> : <i className={`${iconPrefix} ${subscriptionTier === 'pro' ? 'fa-sync' : 'fa-lock'} text-xs sm:text-base`}></i>}
                </button>
              )}
              <button 
                onClick={handleDownloadPdf} 
                disabled={isSharing} 
                className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${subscriptionTier === 'pro' ? 'bg-theme-card text-rose-500' : 'bg-theme-secondary text-theme-text opacity-50'}`}
                title="Download PDF"
              >
                {isSharing ? <i className={`${iconPrefix} fa-spinner fa-spin text-xs sm:text-base`}></i> : <i className={`${iconPrefix} ${subscriptionTier === 'pro' ? 'fa-file-pdf' : 'fa-lock'} text-xs sm:text-base`}></i>}
              </button>
              <button 
                onClick={handlePrint} 
                className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${subscriptionTier === 'pro' ? 'bg-theme-card text-accent' : 'bg-theme-secondary text-theme-text opacity-50'}`}
                title="Print Report"
              >
                <i className={`${iconPrefix} ${subscriptionTier === 'pro' ? 'fa-print' : 'fa-lock'} text-xs sm:text-base`}></i>
              </button>
              {!report.month.includes('|') && (
                <button 
                  onClick={handleCloseMonth} 
                  disabled={isClosing || isLocked}
                  className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all ${isLocked ? 'bg-emerald-500 text-white' : (subscriptionTier === 'pro' ? 'bg-rose-500 text-white' : 'bg-theme-secondary text-theme-text opacity-50')}`}
                  title={isLocked ? t.report.period_closed : "Close Month (Lock Data)"}
                >
                  {isClosing ? <i className={`${iconPrefix} fa-spinner fa-spin text-xs sm:text-base`}></i> : <i className={`${iconPrefix} ${isLocked ? 'fa-check-circle' : (subscriptionTier === 'pro' ? 'fa-lock' : 'fa-lock-open')} text-xs sm:text-base`}></i>}
                </button>
              )}
            </div>
            <div className="w-[2px] h-8 bg-theme-border/20 mx-1 hidden sm:block"></div>
            <button 
              onClick={onClose} 
              className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-rose-500 text-white border-2 border-theme-border flex items-center justify-center shadow-theme-xs active:translate-x-0.5 active:translate-y-0.5 transition-all"
              title="Close"
            >
              <i className={`${iconPrefix} fa-xmark text-xs sm:text-base`}></i>
            </button>
          </div>
        </div>

        <div ref={printRef} className="p-8 sm:p-12 overflow-y-auto custom-scrollbar space-y-12 bg-theme-card print:overflow-visible print:p-0 print:space-y-10 print:bg-white print:text-black">
          <div className="hidden print:block mb-10 border-b-2 border-black pb-6">
            <h1 className="text-3xl font-black uppercase tracking-tighter italic">DIREKAPIN FINANCIAL REPORT</h1>
            <p className="text-sm font-bold uppercase tracking-widest opacity-60 mt-1">{periodLabel}</p>
          </div>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4 print:grid-cols-4">
             <div className="p-4 bg-emerald-500/10 border-2 border-theme-border rounded-2xl shadow-theme-xs print:shadow-none print:border-theme-border/20">
                <p className="text-[8px] font-black uppercase text-emerald-600 mb-1">{t.language === 'en' ? 'Income' : 'Pemasukan'}</p>
                <p className="text-sm font-black font-mono text-theme-text">{formatCurrency(report.summary.totalIncome)}</p>
             </div>
             <div className="p-4 bg-rose-500/10 border-2 border-theme-border rounded-2xl shadow-theme-xs print:shadow-none print:border-theme-border/20">
                <p className="text-[8px] font-black uppercase text-rose-600 mb-1">{t.language === 'en' ? 'Expense' : 'Pengeluaran'}</p>
                <p className="text-sm font-black font-mono text-theme-text">{formatCurrency(report.summary.totalExpenses)}</p>
             </div>
             <div className="p-4 bg-accent/10 border-2 border-theme-border rounded-2xl shadow-theme-xs print:shadow-none print:border-theme-border/20">
                <p className="text-[8px] font-black uppercase text-accent mb-1">{t.report.net_savings}</p>
                <p className="text-sm font-black font-mono text-accent">{formatCurrency(report.summary.totalIncome - report.summary.totalExpenses)}</p>
             </div>
             <div className="p-4 bg-amber-500/10 border-2 border-theme-border rounded-2xl shadow-theme-xs print:shadow-none print:border-theme-border/20">
                <p className="text-[8px] font-black uppercase text-amber-600 mb-1">{t.report.savings_rate}</p>
                <p className="text-sm font-black font-mono text-amber-700">{savingsRate.toFixed(1)}%</p>
             </div>
          </section>

          <section className="flex flex-col md:flex-row gap-8 items-center md:items-start print:flex-row print:gap-10">
             <div className="w-full md:w-1/3 flex flex-col items-center space-y-4 print:w-1/4">
                <div className="relative w-40 h-40 flex items-center justify-center">
                   <svg className="w-full h-full rotate-[-90deg]" viewBox="0 0 128 128">
                      <circle cx="64" cy="64" r="54" fill="none" stroke="currentColor" className="text-theme-border/20" strokeWidth="12" />
                      <circle 
                        cx="64" cy="64" r="54" 
                        fill="none" 
                        stroke={report.healthScore > 75 ? '#10b981' : report.healthScore > 50 ? '#f59e0b' : '#fb7185'} 
                        strokeWidth="12" 
                        strokeDasharray="339.29" 
                        strokeDashoffset={339.29 - (339.29 * report.healthScore / 100)} 
                        strokeLinecap="round" 
                        className="transition-all duration-1000 ease-out"
                      />
                   </svg>
                   <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-4xl font-black text-theme-text">{report.healthScore}</span>
                      <span className="text-[9px] font-black uppercase text-theme-text/40">{t.report.health_score}</span>
                    </div>
                 </div>
                 <div className="text-center space-y-2">
                    <p className={`text-[10px] font-black uppercase px-6 py-1.5 rounded-full border-2 border-theme-border shadow-theme-xs print:shadow-none ${
                      report.healthScore > 75 ? 'bg-emerald-400 text-white' : report.healthScore > 50 ? 'bg-amber-400 text-white' : 'bg-rose-500 text-white'
                    }`}>
                       {report.healthScore > 75 ? t.report.health_good : report.healthScore > 50 ? t.report.health_warn : t.report.health_critical}
                    </p>
                    <p className="text-[8px] font-bold text-theme-text/40 max-w-[120px] mx-auto leading-tight italic">
                       {report.healthScore > 75 
                         ? (t.language === 'en' ? 'Excellent balance! You are managing risk well.' : 'Saldo sangat baik! Anda mengelola risiko dengan bijak.')
                         : report.healthScore > 50 
                           ? (t.language === 'en' ? 'Steady progress, keep an eye on occasional drifts.' : 'Kemajuan stabil, waspadai pengeluaran sesekali.')
                           : (t.language === 'en' ? 'Urgent attention needed for savings rate.' : 'Perlu perhatian khusus pada tingkat tabungan.')}
                    </p>
                 </div>
              </div>
             <div className="flex-1 space-y-6">
                <div>
                   <h3 className="text-xs font-black uppercase tracking-widest flex items-center mb-3"><i className={`${iconPrefix} fa-brain mr-3 text-accent print:text-black`}></i> {t.report.ai_analysis}{report.isEnriching && (
                         <span className="ml-3 px-2 py-0.5 bg-accent/10 text-accent text-[8px] font-black rounded-full animate-pulse flex items-center">
                            <i className="fa-solid fa-circle-notch fa-spin mr-1"></i> ENRICHING...
                         </span>
                       )}</h3>
                   <div className="p-6 bg-theme-bg border-2 border-theme-border rounded-[32px] text-sm leading-relaxed text-theme-text print:bg-transparent print:border-0 print:p-0 print:text-sm print:text-black relative overflow-hidden">
                                             {report.isEnriching && (
                         <div className="absolute inset-0 bg-theme-bg/40 backdrop-blur-[1px] flex items-center justify-center z-10 print:hidden">
                            <div className="flex flex-col items-center">
                               <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mb-2"></div>
                               <p className="text-[10px] font-black uppercase tracking-widest text-accent">Omni-Brain is analyzing...</p>
                            </div>
                         </div>
                       )}
                       <p className="italic">"{report.insights}"</p>
                   </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   {report.topExpense && (
                     <div className="p-4 border-2 border-theme-border rounded-2xl bg-rose-500/5 print:border-theme-border/20">
                        <p className="text-[8px] font-black uppercase text-rose-500 mb-1">{t.report.top_expense}</p>
                        <p className="text-[10px] font-black uppercase truncate text-theme-text">{report.topExpense.description}</p>
                        <p className="text-xs font-black font-mono text-rose-500 mt-1">{formatCurrency(report.topExpense.amount)}</p>
                     </div>
                   )}
                   {report.topIncome && (
                     <div className="p-4 border-2 border-theme-border rounded-2xl bg-emerald-500/5 print:border-theme-border/20">
                        <p className="text-[8px] font-black uppercase text-emerald-500 mb-1">{t.report.top_income}</p>
                        <p className="text-[10px] font-black uppercase truncate text-theme-text">{report.topIncome.description}</p>
                        <p className="text-xs font-black font-mono text-emerald-600 mt-1">{formatCurrency(report.topIncome.amount)}</p>
                     </div>
                   )}
                </div>

                {/* New Averages Section */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                   <div className="p-3 border-2 border-theme-border rounded-xl bg-theme-bg/50">
                      <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.report.daily_avg_income}</p>
                      <p className="text-[10px] font-black font-mono text-emerald-600">{formatCurrency(report.dailyAverageIncome || 0)}</p>
                   </div>
                   <div className="p-3 border-2 border-theme-border rounded-xl bg-theme-bg/50">
                      <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.report.weekly_avg_income}</p>
                      <p className="text-[10px] font-black font-mono text-emerald-600">{formatCurrency(report.weeklyAverageIncome || 0)}</p>
                   </div>
                   <div className="p-3 border-2 border-theme-border rounded-xl bg-theme-bg/50">
                      <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.report.daily_avg_expense}</p>
                      <p className="text-[10px] font-black font-mono text-rose-500">{formatCurrency(report.dailyAverageExpense || 0)}</p>
                   </div>
                   <div className="p-3 border-2 border-theme-border rounded-xl bg-theme-bg/50">
                      <p className="text-[7px] font-black uppercase text-theme-text/40 mb-1">{t.report.weekly_avg_expense}</p>
                      <p className="text-[10px] font-black font-mono text-rose-500">{formatCurrency(report.weeklyAverageExpense || 0)}</p>
                   </div>
                </div>

                {/* Recurring Patterns Section */}
                {report.recurringPatterns && report.recurringPatterns.length > 0 && (
                  <div className="p-4 border-2 border-theme-border rounded-2xl bg-amber-500/5">
                     <h4 className="text-[9px] font-black uppercase tracking-widest text-amber-600 mb-2 flex items-center">
                        <i className={`${iconPrefix} fa-repeat mr-2`}></i> {t.report.recurring_patterns}
                     </h4>
                     <ul className="space-y-1">
                        {report.recurringPatterns.map((pattern, idx) => (
                          <li key={idx} className="text-[10px] font-bold text-theme-text flex items-start">
                             <span className="mr-2 text-amber-500">•</span> {pattern}
                          </li>
                        ))}
                     </ul>
                  </div>
                )}

                {/* Investment Advice Section */}
                {report.investmentAdvice && report.investmentAdvice.length > 0 && (
                  <div className="p-4 border-2 border-theme-border rounded-2xl bg-indigo-500/5">
                     <h4 className="text-[9px] font-black uppercase tracking-widest text-indigo-600 mb-2 flex items-center">
                        <i className={`${iconPrefix} fa-coins mr-2`}></i> {t.report.investment_advice}
                     </h4>
                     <ul className="space-y-2">
                        {report.investmentAdvice.map((advice, idx) => (
                          <li key={idx} className="text-[10px] font-bold text-theme-text flex items-start leading-relaxed">
                             <span className="mr-2 text-indigo-500">→</span> {advice}
                          </li>
                        ))}
                     </ul>
                  </div>
                )}
             </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-12 print:grid-cols-2 print:gap-10">
             <div className="space-y-6">
                <h3 className="text-xs font-black uppercase tracking-widest flex items-center"><i className={`${iconPrefix} fa-chart-pie mr-3 text-accent print:text-black`}></i> {t.report.expense_anatomy}</h3>
                <div className="space-y-4">
                   {sortedExpenses.length > 0 ? sortedExpenses.map(([cat, amount], idx) => {
                      const totalExp = report.summary.totalExpenses || 1;
                      const share = (amount / totalExp) * 100;
                      return (
                         <div key={cat} className="space-y-1.5">
                            <div className="flex justify-between text-[10px] font-bold"><span className="uppercase text-theme-text/50">{idx+1}. {cat}</span><span className="font-mono text-theme-text">{share.toFixed(1)}%</span></div>
                            <div className="flex items-center space-x-3">
                               <div className="flex-1 h-2 bg-theme-text/10 rounded-full overflow-hidden border border-theme-border/10"><div className="h-full bg-accent" style={{ width: `${Math.max(0.5, share)}%` }}></div></div>
                               <span className="text-[10px] font-black font-mono w-20 text-right text-theme-text">{formatCurrency(amount)}</span>
                            </div>
                         </div>
                      );
                   }) : <p className="text-[10px] font-bold text-theme-text/40 italic">{t.report.no_data}</p>}
                </div>
             </div>
             <div className="space-y-6">
                <h3 className="text-xs font-black uppercase tracking-widest flex items-center"><i className={`${iconPrefix} fa-bullseye mr-3 text-rose-500 print:text-black`}></i> {t.report.budget_analysis}</h3>
                <div className="space-y-4">
                   {report.budgetUsage.length > 0 ? report.budgetUsage.map(bu => {
                      const limit = bu.limit || 1;
                      const percent = (bu.spent / limit) * 100;
                      return (
                         <div key={bu.category} className="space-y-1.5">
                            <div className="flex justify-between text-[10px] font-bold"><span className="uppercase text-theme-text/50">{bu.category}</span><span className={bu.spent > bu.limit ? 'text-rose-500' : 'text-theme-text/40'}>{percent.toFixed(0)}%</span></div>
                            <div className="h-2 bg-theme-text/10 rounded-full overflow-hidden border border-theme-border/10"><div className={`h-full ${bu.spent > bu.limit ? 'bg-rose-500' : 'bg-accent'}`} style={{ width: `${Math.min(Math.max(bu.spent > 0 ? 0.5 : 0, percent), 100)}%` }}></div></div>
                            <div className="flex justify-between text-[8px] font-mono text-theme-text/40"><span>Limit: {formatCurrency(bu.limit)}</span><span>Sisa: {formatCurrency(Math.max(0, bu.limit - bu.spent))}</span></div>
                         </div>
                      );
                   }) : <p className="text-[10px] font-bold text-theme-text/40 italic">{t.report.no_budget}</p>}
                </div>
             </div>
          </section>

          <section className="p-8 bg-accent/5 border-2 border-dashed border-accent rounded-[40px] space-y-8 print:border-theme-border/20 print:bg-transparent print:p-4">
             <h3 className="text-sm font-black uppercase tracking-widest text-accent flex items-center print:text-black"><i className={`${iconPrefix} fa-lightbulb mr-3`}></i> {t.report.expert_recommendations}</h3>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {report.tips.map((tip, idx) => (
                   <div key={idx} className="flex items-start space-x-4">
                     <div className="w-8 h-8 rounded-xl bg-accent border-2 border-theme-border flex items-center justify-center shrink-0 font-black text-xs text-accent-text shadow-theme-xs print:bg-white print:text-black print:shadow-none">
                       {idx + 1}
                     </div>
                     <p className="text-sm font-bold leading-relaxed text-theme-text print:text-sm print:text-black">
                       {tip}
                     </p>
                   </div>
                ))}
             </div>
          </section>
        </div>

        {/* Hidden Share Card for Social Media */}
        <div className="fixed -left-[9999px] top-0">
          <div 
            ref={shareRef}
            className="w-[1080px] h-[1920px] bg-white p-20 flex flex-col justify-between relative overflow-hidden font-sans"
            style={{ 
              backgroundImage: 'radial-gradient(circle at 2px 2px, #e5e7eb 1px, transparent 0)',
              backgroundSize: '40px 40px'
            }}
          >
            {/* Background Accents */}
            <div className="absolute top-[-100px] right-[-100px] w-[500px] h-[500px] bg-accent/10 rounded-full blur-[100px]"></div>
            <div className="absolute bottom-[-100px] left-[-100px] w-[500px] h-[500px] bg-retro-indigo/10 rounded-full blur-[100px]"></div>

            {/* Header */}
            <div className="relative z-10 space-y-6">
              <div className="flex items-center space-x-6">
                <div className="w-24 h-24 bg-white border-8 border-black rounded-[32px] flex items-center justify-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                  <img src="/icon-192.png" alt="Logo" className="w-16 h-16" />
                </div>
                <div>
                  <h1 className="text-6xl font-black uppercase tracking-tighter text-black">direkapin</h1>
                  <p className="text-2xl font-black uppercase text-accent tracking-widest">Financial AI Agent</p>
                </div>
              </div>
              <div className="h-4 w-full bg-black rounded-full"></div>
            </div>

            {/* Main Content */}
            <div className="relative z-10 flex-1 flex flex-col justify-center space-y-20">
              <div className="space-y-4">
                <p className="text-3xl font-black uppercase text-black/40 tracking-[0.2em]">{t.report.period}</p>
                <h2 className="text-8xl font-black uppercase tracking-tighter text-black">{periodLabel}</h2>
              </div>

              <div className="grid grid-cols-1 gap-10">
                <div className="bg-white border-8 border-black p-12 rounded-[60px] shadow-[16px_16px_0px_0px_rgba(0,0,0,1)] transform -rotate-1">
                  <p className="text-3xl font-black uppercase text-black/40 mb-4">{t.report.health_score}</p>
                  <div className="flex items-end space-x-6">
                    <span className="text-[180px] font-black leading-none text-black">{report.healthScore}</span>
                    <div className="pb-6">
                      <p className={`text-4xl font-black uppercase px-8 py-3 rounded-full border-2 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] ${
                        report.healthScore > 70 ? 'bg-emerald-400 text-white' : report.healthScore > 40 ? 'bg-amber-400 text-white' : 'bg-rose-500 text-white'
                      }`}>
                        {report.healthScore > 70 ? t.report.health_good : report.healthScore > 40 ? t.report.health_warn : t.report.health_critical}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-10">
                  <div className="bg-emerald-500 border-8 border-black p-10 rounded-[50px] shadow-[10px_10px_0px_0px_rgba(0,0,0,0.2)] transform rotate-1 text-white">
                    <p className="text-2xl font-black uppercase opacity-70 mb-2">{t.language === 'en' ? 'Income' : 'Pemasukan'}</p>
                    <p className="text-5xl font-black font-mono">{formatCurrency(report.summary.totalIncome)}</p>
                  </div>
                  <div className="bg-rose-500 border-8 border-black p-10 rounded-[50px] shadow-[10px_10px_0px_0px_rgba(0,0,0,0.2)] transform -rotate-1 text-white">
                    <p className="text-2xl font-black uppercase opacity-70 mb-2">{t.language === 'en' ? 'Expense' : 'Pengeluaran'}</p>
                    <p className="text-5xl font-black font-mono">{formatCurrency(report.summary.totalExpenses)}</p>
                  </div>
                </div>

                <div className="bg-accent border-8 border-black p-12 rounded-[60px] shadow-[16px_16px_0px_0px_rgba(0,0,0,1)] text-accent-text">
                  <p className="text-3xl font-black uppercase opacity-70 mb-6">{t.report.ai_analysis}</p>
                  <p className="text-4xl font-bold leading-relaxed italic">"{report.insights}"</p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="relative z-10 flex justify-between items-end">
              <div className="space-y-4">
                <p className="text-2xl font-black uppercase text-black/40 tracking-widest">Scan to join</p>
                <div className="w-40 h-40 bg-white border-2 border-black p-2 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center">
                   <img src="/icon-192.png" alt="QR" className="w-24 h-24 opacity-20" />
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-black uppercase text-black">direkapin.app</p>
                <p className="text-xl font-bold text-black/40 uppercase">Your Personal Financial AI Agent</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MonthlyReportModal;
