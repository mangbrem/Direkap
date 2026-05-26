import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { financeService } from '../services/financeService';
import { auth, db, authService } from '../services/firebase';
import { collection, query, where, getDocs, updateDoc, doc, addDoc, serverTimestamp, writeBatch, getDoc, orderBy } from 'firebase/firestore';

interface AdminUser {
  id: string;
  username: string;
  email?: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  subscriptionExpiry: string | null;
  aiUsageCount: number;
  ocrUsageCount?: number;
  liveUsageCount?: number;
  createdAt: string;
}

const formatValue = (val: string | number) => {
  if (val === undefined || val === null || val === '') return '';
  const str = String(val);
  const isNegative = str.startsWith('-');
  const clean = str.replace(/[^\d]/g, '');
  if (!clean) return isNegative ? '-' : '';
  const formatted = new Intl.NumberFormat('id-ID').format(parseInt(clean));
  return isNegative ? `-${formatted}` : formatted;
};

const unformatValue = (val: string) => {
  const str = String(val);
  const isNegative = str.startsWith('-');
  const clean = str.replace(/[^\d]/g, '');
  return isNegative ? `-${clean}` : clean;
};

interface AdminDashboardProps {
  onClose: () => void;
  iconPrefix: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onClose, iconPrefix }) => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [manualPayments, setManualPayments] = useState<any[]>([]);
  const [businessTransactions, setBusinessTransactions] = useState<any[]>([]);
  const [businessFinancials, setBusinessFinancials] = useState<any>(null);
  const [businessLedger, setBusinessLedger] = useState<any[]>([]);
  const [businessSubTab, setBusinessSubTab] = useState<'overview' | 'ledger' | 'financials' | 'coa'>('overview');
  const [adminStats, setAdminStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pro'>('all');
  const [activeTab, setActiveTab] = useState<'users' | 'payments' | 'stats' | 'business' | 'api_keys'>('users');
  const [showBizModal, setShowBizModal] = useState(false);
  const [editingBizTx, setEditingBizTx] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Admin API Keys State
  const [apiConfig, setApiConfig] = useState<any>(null);
  const [apiSaving, setApiSaving] = useState(false);
  const [apiSuccess, setApiSuccess] = useState('');

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      // console.log("AdminDashboard: Loading data for tab", activeTab);
      if (activeTab === 'users') {
        const data = await financeService.getAdminUsers();
        // console.log("AdminDashboard: Fetched users", data?.length || 0);
        setUsers(data || []);
      }
      if (activeTab === 'stats') {
        const stats = await financeService.getAdminStats();
        // console.log("AdminDashboard: Fetched stats", stats);
        setAdminStats(stats);
      }
      if (activeTab === 'business') {
        const data = await financeService.getBusinessTransactions();
        setBusinessTransactions(data);
        const financials = await financeService.getBusinessFinancials();
        setBusinessFinancials(financials);
        const ledger = await financeService.getBusinessLedger();
        setBusinessLedger(ledger);
      }
      if (activeTab === 'payments') {
        try {
          const q = query(
            collection(db, 'manual_payments')
            // Removing where clause to load all historical payments
          );
          const snap = await getDocs(q);
          const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          // Client-side sort by timestamp
          data.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          
          setManualPayments(data);
        } catch (fetchErr: any) {
          console.error("Error fetching manual payments:", fetchErr);
          setError("Gagal memuat pembayaran: " + fetchErr.message);
        }
      }
      if (activeTab === 'api_keys') {
        const { adminApiService } = await import('../services/adminApiService');
        const config = await adminApiService.getFullConfig();
        if (config) {
          setApiConfig(config);
        } else {
          setApiConfig({
            free: { geminiApiKey: '', geminiModel: 'gemini-2.5-flash', groqApiKey: '', groqModel: '', openRouterApiKey: '', openRouterModel: '', cohereApiKey: '', cohereModel: '' },
            paid: { geminiApiKey: '', geminiModel: 'gemini-2.5-flash', groqApiKey: '', groqModel: '', openRouterApiKey: '', openRouterModel: '', cohereApiKey: '', cohereModel: '' }
          });
        }
      }
    } catch (err: any) {
      console.error("Failed to load admin data:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleApprovePayment = async (payment: any) => {
    try {
      setLoading(true);
      
      const batch = writeBatch(db);

      const profileRef = doc(db, 'profiles', payment.userId);
      const profileSnap = await getDoc(profileRef);
      const profileData = profileSnap.data();
      const currentSettings = profileData?.settings || {};

      // 1. Calculate New Expiry Date (Add to existing if active)
      let startDate = new Date();
      if (profileData?.subscriptionExpiry) {
        const currentExpiry = new Date(profileData.subscriptionExpiry);
        if (currentExpiry > startDate) {
          startDate = currentExpiry;
        }
      }

      const expiryDate = new Date(startDate);
      if (payment.plan === 'yearly') {
        expiryDate.setFullYear(expiryDate.getFullYear() + 1);
      } else {
        expiryDate.setMonth(expiryDate.getMonth() + 1);
      }

      // 2. Update User Subscription and Clear Manual Payment Status
      batch.update(profileRef, {
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        subscriptionExpiry: expiryDate.toISOString(),
        manualPaymentStatus: 'approved',
        manualPaymentAmount: 0,
        manualPaymentPlan: null,
        manualPaymentDate: null,
        updatedAt: new Date().toISOString()
      });

      // 2. Update Payment Status
      const paymentRef = doc(db, 'manual_payments', payment.id);
      batch.update(paymentRef, { 
        status: 'approved', 
        approvedAt: new Date().toISOString() 
      });

      await batch.commit();

      // 3. Record in Business Transactions (Client Side)
      try {
        const { financeService } = await import('../services/financeService');
        await financeService.saveBusinessTransaction({
          type: 'income',
          amount: Number(payment.amount),
          category: 'Pendapatan Langganan',
          description: `[Auto] Langganan ${payment.plan} - ${payment.username}`,
          date: new Date().toISOString()
        });
      } catch (ledgerErr) {
        console.error("Failed to record business transaction:", ledgerErr);
      }

      alert("Payment approved successfully!");
      loadData();
    } catch (err: any) {
      console.error("Approval error:", err);
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRejectPayment = async (paymentId: string, userId: string) => {
    try {
      setLoading(true);
      
      const batch = writeBatch(db);

      // 1. Update Payment Status to rejected
      const paymentRef = doc(db, 'manual_payments', paymentId);
      batch.update(paymentRef, { 
        status: 'rejected', 
        rejectedAt: new Date().toISOString() 
      });

      // 2. Update User Profile Top Level
      const profileRef = doc(db, 'profiles', userId);
      batch.update(profileRef, {
        manualPaymentStatus: 'rejected',
        manualPaymentPlan: null,
        manualPaymentDate: null
      });

      await batch.commit();

      alert("Payment request rejected.");
      loadData();
    } catch (err: any) {
      console.error("Rejection error:", err);
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users ? users.filter(u => filter === 'all' || u.subscriptionTier === 'pro') : [];
  const proCount = users ? users.filter(u => u.subscriptionTier === 'pro').length : 0;

  return (
    <div className="fixed inset-0 z-[110] bg-theme-bg flex flex-col overflow-hidden">
      {/* Header */}
      <header className="p-4 md:p-6 border-b-2 border-theme-border bg-theme-secondary flex flex-col md:flex-row md:items-center justify-between gap-4 z-10 shrink-0">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 md:w-12 md:h-12 bg-theme-card border-2 border-theme-border rounded-xl flex items-center justify-center shadow-theme-sm shrink-0">
            <i className={`${iconPrefix} fa-shield-halved text-xl md:text-2xl text-accent`}></i>
          </div>
          <div className="min-w-0">
            <h1 className="text-lg md:text-2xl font-black uppercase tracking-tighter italic leading-none truncate text-theme-text">Admin Command Center</h1>
            <p className="text-[8px] md:text-[10px] font-black uppercase opacity-60 mt-1 text-theme-text">Monitoring & User Management</p>
          </div>
        </div>
        <div className="flex items-center justify-between md:justify-end gap-2">
          {/* Admin Database Status */}
          <div className={`hidden md:flex items-center px-3 py-1.5 rounded-lg border-2 border-theme-border font-black uppercase text-[8px] tracking-widest shadow-theme-sm mr-2 z-20 ${error ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600'}`}>
            <div className={`w-1.5 h-1.5 rounded-full mr-2 ${error ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
            {error ? 'DB OFFLINE' : 'DB ONLINE'}
          </div>

          <button 
            onClick={loadData}
            className="w-10 h-10 md:w-12 md:h-12 border-2 border-theme-border rounded-xl bg-theme-card text-theme-text shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all shrink-0"
            title="Refresh Data"
          >
            <i className={`${iconPrefix} fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
          </button>
            <div className="flex bg-theme-card p-1 border-2 border-theme-border rounded-xl shadow-theme-sm">
            {[
              { id: 'users', icon: 'fa-users', label: 'Users' },
              { id: 'payments', icon: 'fa-money-bill-transfer', label: 'Payments' },
              { id: 'business', icon: 'fa-briefcase', label: 'Business' },
              { id: 'stats', icon: 'fa-chart-pie', label: 'Stats' },
              { id: 'api_keys', icon: 'fa-key', label: 'API Keys' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-[9px] md:text-[10px] font-black uppercase transition-all flex items-center ${activeTab === tab.id ? 'bg-theme-text text-theme-card' : 'text-theme-text/40 hover:bg-theme-secondary/50'}`}
              >
                <i className={`${iconPrefix} ${tab.icon} ${activeTab === tab.id ? 'mr-0 md:mr-2' : ''}`}></i>
                <span className={`${activeTab === tab.id ? 'inline' : 'hidden md:inline'} ml-1 md:ml-0`}>{tab.label}</span>
              </button>
            ))}
          </div>
          <button onClick={onClose} className="w-10 h-10 md:w-12 md:h-12 border-2 border-theme-border rounded-xl bg-retro-rose text-white shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all shrink-0">
            <i className={`${iconPrefix} fa-xmark`}></i>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-auto custom-scrollbar bg-theme-border/5">
        {activeTab === 'users' && (
          <div className="flex flex-col min-h-full">
            {/* Stats Bar */}
            <div className="p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-theme-card border-2 border-theme-border p-4 rounded-2xl shadow-theme">
                <p className="text-[10px] font-black uppercase opacity-50 mb-1 text-theme-text">Total Users</p>
                <p className="text-2xl md:text-3xl font-black text-theme-text">{users.length}</p>
              </div>
              <div className="bg-emerald-400 border-2 border-theme-border p-4 rounded-2xl shadow-theme text-white">
                <p className="text-[10px] font-black uppercase opacity-80 mb-1">Pro Subscriptions</p>
                <p className="text-2xl md:text-3xl font-black">{proCount}</p>
              </div>
              <div className="bg-accent border-2 border-theme-border p-4 rounded-2xl shadow-theme text-white flex flex-col justify-between sm:col-span-2 lg:col-span-1">
                <div>
                  <p className="text-[10px] font-black uppercase opacity-80 mb-1">Conversion Rate</p>
                  <p className="text-2xl md:text-3xl font-black">{users.length > 0 ? ((proCount / users.length) * 100).toFixed(1) : 0}%</p>
                </div>
                <button 
                  onClick={async () => {
                    if (window.confirm("Generate 1 year of demo data for YOUR account? This will add many transactions.")) {
                      setLoading(true);
                      const res = await financeService.generateDemoData();
                      setLoading(false);
                      alert(res.message);
                      if (res.success) window.location.reload();
                    }
                  }}
                  className="mt-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all border-2 border-white/30"
                >
                  <i className={`${iconPrefix} fa-vial mr-1`}></i> Generate Demo Data
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="px-4 md:px-6 py-2 flex items-center justify-between gap-4">
              <div className="flex bg-theme-card p-1 border-2 border-theme-border rounded-xl shadow-theme-sm">
                <button 
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1.5 md:px-4 md:py-2 rounded-lg font-black uppercase text-[9px] md:text-[10px] transition-all ${filter === 'all' ? 'bg-theme-text text-theme-card' : 'text-theme-text/40'}`}
                >
                  All Users
                </button>
                <button 
                  onClick={() => setFilter('pro')}
                  className={`px-3 py-1.5 md:px-4 md:py-2 rounded-lg font-black uppercase text-[9px] md:text-[10px] transition-all ${filter === 'pro' ? 'bg-emerald-500 text-white' : 'text-theme-text/40'}`}
                >
                  Pro Only
                </button>
              </div>
              <button onClick={loadData} className="w-10 h-10 border-2 border-theme-border rounded-xl bg-theme-card text-accent shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all">
                <i className={`${iconPrefix} fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
              </button>
            </div>

            {/* User Table */}
            <div className="p-4 md:p-6">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i>
                </div>
              ) : (
                <div className="border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg bg-theme-card">
                  <div className="overflow-x-auto scrollbar-hide">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead className="bg-theme-text text-theme-card uppercase text-[10px] font-black italic tracking-widest">
                        <tr>
                          <th className="p-5 border-r border-theme-card/20">User / ID</th>
                          <th className="p-5 border-r border-theme-card/20">Tier</th>
                          <th className="p-5 border-r border-theme-card/20">Status</th>
                          <th className="p-5 border-r border-theme-card/20">AI Usage (Daily Stats)</th>
                          <th className="p-5 border-r border-theme-card/20">Expiry</th>
                          <th className="p-5 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y-2 divide-theme-border/10">
                        {filteredUsers.length > 0 ? (
                          filteredUsers.map(user => (
                            <tr key={user.id} className="hover:bg-theme-secondary/5 transition-colors">
                              <td className="p-5 border-r-2 border-theme-border/10">
                                <p className="font-black text-xs text-theme-text">{user.username || 'Anonymous'}</p>
                                {user.email && <p className="text-[10px] font-bold text-accent truncate">{user.email}</p>}
                                <p className="text-[8px] font-mono opacity-40 truncate max-w-[120px] text-theme-text" title={user.id}>{user.id}</p>
                              </td>
                              <td className="p-5 border-r-2 border-theme-border/10">
                                <span className={`px-3 py-1 rounded-lg border-2 border-theme-border text-[8px] font-black uppercase shadow-theme-sm ${user.subscriptionTier === 'pro' ? 'bg-retro-yellow text-retro-black' : 'bg-theme-card text-theme-text'}`}>
                                  {user.subscriptionTier}
                                </span>
                              </td>
                              <td className="p-5 border-r-2 border-theme-border/10">
                                <span className={`text-[10px] font-black uppercase italic ${user.subscriptionStatus === 'active' ? 'text-emerald-600' : 'text-theme-text/30'}`}>
                                  {user.subscriptionStatus}
                                </span>
                              </td>
                              <td className="p-5 border-r-2 border-theme-border/10 w-64">
                                <div className="space-y-4">
                                  {/* Chat AI Usage */}
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[10px] font-black uppercase text-accent">Chat AI</span>
                                      <span className="text-[10px] font-bold text-theme-text/60">{user.aiUsageCount} / 50</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-theme-text/5 rounded-full overflow-hidden border border-theme-border/10">
                                      <div 
                                        className={`h-full ${(user.aiUsageCount || 0) >= 50 ? 'bg-retro-rose' : 'bg-accent'}`} 
                                        style={{ width: `${Math.min(((user.aiUsageCount || 0) / 50) * 100, 100)}%` }}
                                      ></div>
                                    </div>
                                  </div>

                                  {/* Live Voice AI Usage */}
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[10px] font-black uppercase text-emerald-500">Live Voice</span>
                                      <span className="text-[10px] font-bold text-theme-text/60">{user.liveUsageCount || 0} / 25</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-theme-text/5 rounded-full overflow-hidden border border-theme-border/10">
                                      <div 
                                        className={`h-full ${(user.liveUsageCount || 0) >= 25 ? 'bg-retro-rose' : 'bg-emerald-500'}`} 
                                        style={{ width: `${Math.min(((user.liveUsageCount || 0) / 25) * 100, 100)}%` }}
                                      ></div>
                                    </div>
                                  </div>

                                  {/* OCR Reading Usage */}
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[10px] font-black uppercase text-retro-yellow">Scanner/OCR</span>
                                      <span className="text-[10px] font-bold text-theme-text/60">{user.ocrUsageCount || 0} / 20</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-theme-text/5 rounded-full overflow-hidden border border-theme-border/10">
                                      <div 
                                        className={`h-full ${(user.ocrUsageCount || 0) >= 20 ? 'bg-retro-rose' : 'bg-retro-yellow'}`} 
                                        style={{ width: `${Math.min(((user.ocrUsageCount || 0) / 20) * 100, 100)}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="p-5 border-r-2 border-theme-border/10">
                                <p className="text-[10px] font-black text-theme-text/60">
                                  {user.subscriptionExpiry ? new Date(user.subscriptionExpiry).toLocaleDateString() : 'PERMANENT'}
                                </p>
                              </td>
                              <td className="p-5 text-center">
                                <button 
                                  onClick={async () => {
                                    if (window.confirm(`Yakin ingin menghapus seluruh data user ${user.username || user.id} secara permanen? Tindakan ini tidak dapat dibatalkan.`)) {
                                      try {
                                        setLoading(true);
                                        await financeService.deleteUserTotal(user.id);
                                        alert("User data berhasil dihapus dari cloud.");
                                        loadData();
                                      } catch (err: any) {
                                        console.error("Delete user error:", err);
                                        alert("Gagal menghapus data: " + err.message);
                                        setLoading(false);
                                      }
                                    }
                                  }}
                                  className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 border border-rose-200 hover:bg-rose-500 hover:text-white transition-colors flex items-center justify-center mx-auto"
                                  title="Delete User Data"
                                >
                                  <i className={`${iconPrefix} fa-trash text-xs`}></i>
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="p-20 text-center">
                              <div className="flex flex-col items-center space-y-4">
                                <div className="w-16 h-16 bg-theme-border/10 rounded-full flex items-center justify-center text-theme-text/20">
                                  <i className={`${iconPrefix} fa-users-slash text-2xl`}></i>
                                </div>
                                <p className="text-xs font-black uppercase text-theme-text/40 tracking-widest">No users found</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="p-4 md:p-6">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i>
              </div>
            ) : (
              <div className="border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg bg-theme-card">
                <div className="overflow-x-auto scrollbar-hide">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead className="bg-theme-text text-theme-card uppercase text-[10px] font-black italic tracking-widest">
                      <tr>
                        <th className="p-5 border-r border-theme-card/20">Timestamp</th>
                        <th className="p-5 border-r border-theme-card/20">Username</th>
                        <th className="p-5 border-r border-theme-card/20">Plan</th>
                        <th className="p-5 border-r border-theme-card/20">Amount</th>
                        <th className="p-5 border-r border-theme-card/20">Method</th>
                        <th className="p-5 border-r border-theme-card/20">Status</th>
                        <th className="p-5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-theme-border/10">
                      {manualPayments.length > 0 ? (
                        manualPayments.map(payment => (
                          <tr key={payment.id} className={`transition-colors ${payment.status === 'pending' ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-theme-secondary/5'}`}>
                            <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-mono text-theme-text opacity-70">
                              {new Date(payment.timestamp).toLocaleString('id-ID')}
                            </td>
                            <td className="p-5 border-r-2 border-theme-border/10">
                              <p className="text-[10px] font-black text-theme-text">{payment.username}</p>
                              <p className="text-[8px] font-mono opacity-40">{payment.userId}</p>
                            </td>
                            <td className="p-5 border-r-2 border-theme-border/10">
                              <span className="px-2 py-1 bg-theme-secondary text-theme-secondary-text border-2 border-theme-border rounded-lg text-[8px] font-black uppercase">
                                {payment.plan}
                              </span>
                            </td>
                            <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-black font-mono text-emerald-600">
                              Rp {typeof payment.amount === 'number' ? payment.amount.toLocaleString('id-ID') : Number(payment.amount).toLocaleString('id-ID')}
                            </td>
                            <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-black uppercase text-theme-text opacity-70">
                              {payment.method}
                            </td>
                            <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-black uppercase">
                              {payment.status === 'pending' ? (
                                <span className="text-amber-600 bg-amber-100 px-2 py-1 border border-amber-300 rounded">Pending</span>
                              ) : payment.status === 'approved' ? (
                                <span className="text-emerald-600 bg-emerald-100 px-2 py-1 border border-emerald-300 rounded">Approved</span>
                              ) : (
                                <span className="text-rose-600 bg-rose-100 px-2 py-1 border border-rose-300 rounded">Rejected</span>
                              )}
                            </td>
                            <td className="p-5">
                              {payment.status === 'pending' ? (
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <button 
                                    onClick={() => handleApprovePayment(payment)}
                                    className="px-4 py-2 bg-emerald-500 text-white border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all flex-1"
                                  >
                                    Approve
                                  </button>
                                  <button 
                                    onClick={() => handleRejectPayment(payment.id, payment.userId)}
                                    className="px-4 py-2 bg-retro-rose text-white border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all flex-1"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <p className="text-[10px] font-black opacity-30 text-center">No Action</p>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="p-20 text-center">
                            <div className="flex flex-col items-center space-y-4">
                              <div className="w-16 h-16 bg-theme-border/10 rounded-full flex items-center justify-center text-theme-text/20">
                                <i className={`${iconPrefix} fa-money-bill-transfer text-2xl`}></i>
                              </div>
                              <p className="text-xs font-black uppercase text-theme-text/40 tracking-widest">No manual payments</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="p-4 md:p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black uppercase italic tracking-tighter text-theme-text">Platform Statistics</h2>
                <p className="text-[10px] font-bold text-theme-text/50 uppercase">Global Overview</p>
              </div>
              <button 
                onClick={loadData}
                className="w-10 h-10 border-2 border-theme-border rounded-xl bg-theme-card text-accent shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                <i className={`${iconPrefix} fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-64">
                <i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i>
              </div>
            ) : adminStats ? (
              <>
                {/* Key Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-theme-card border-2 border-theme-border p-4 rounded-2xl shadow-theme">
                    <p className="text-[10px] font-black uppercase opacity-50 mb-1 text-theme-text">Total Users</p>
                    <p className="text-2xl font-black text-theme-text">{adminStats.totalUsers}</p>
                    <p className="text-[8px] font-bold text-emerald-500 mt-1">Growth: {adminStats.proUsers} Pro</p>
                  </div>
                  <div className="bg-theme-card border-2 border-theme-border p-4 rounded-2xl shadow-theme">
                    <p className="text-[10px] font-black uppercase opacity-50 mb-1 text-theme-text">Total Transactions</p>
                    <p className="text-2xl font-black text-theme-text">{adminStats.totalTransactions.toLocaleString()}</p>
                    <p className="text-[8px] font-bold text-theme-text/40 mt-1">Global activity</p>
                  </div>
                  <div className="bg-emerald-500 border-2 border-theme-border p-4 rounded-2xl shadow-theme text-white">
                    <p className="text-[10px] font-black uppercase opacity-80 mb-1">Business Revenue</p>
                    <p className="text-2xl font-black">Rp {(businessFinancials?.summary?.totalRevenue || (adminStats.businessRevenue + adminStats.manualPaymentsRevenue)).toLocaleString()}</p>
                    <p className="text-[8px] font-bold opacity-70 mt-1">Total app income</p>
                  </div>
                  <div className="bg-retro-rose border-2 border-theme-border p-4 rounded-2xl shadow-theme text-white">
                    <p className="text-[10px] font-black uppercase opacity-80 mb-1">Business Expenses</p>
                    <p className="text-2xl font-black">Rp {(businessFinancials?.summary?.totalExpenses || adminStats.businessExpenses).toLocaleString()}</p>
                    <p className="text-[8px] font-bold opacity-70 mt-1">Operational costs</p>
                  </div>
                </div>

                {/* Profit/Loss Summary */}
                <div className="bg-theme-card border-2 border-theme-border p-6 rounded-[2.5rem] shadow-theme-lg">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-black uppercase italic italic tracking-tighter text-theme-text">Business Performance</h3>
                    <div className="px-4 py-1 bg-theme-secondary border-2 border-theme-border rounded-full text-[10px] font-black uppercase text-theme-text">
                      Net Income: Rp {(businessFinancials?.summary?.netIncome || (adminStats.businessRevenue + adminStats.manualPaymentsRevenue - adminStats.businessExpenses)).toLocaleString()}
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-bold text-theme-text">
                      <span>Total Revenue (All Sources)</span>
                      <span className="text-emerald-600">Rp {(businessFinancials?.summary?.totalRevenue || (adminStats.businessRevenue + adminStats.manualPaymentsRevenue)).toLocaleString()}</span>
                    </div>
                    <div className="w-full h-px bg-theme-border/10"></div>
                    <div className="flex items-center justify-between text-xs font-bold text-theme-text">
                      <span>Total Expenses</span>
                      <span className="text-retro-rose">- Rp {(businessFinancials?.summary?.totalExpenses || adminStats.businessExpenses).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Debug Info for Admin */}
                <div className="mt-8 p-4 bg-theme-secondary border-2 border-dashed border-theme-border rounded-xl">
                  <h4 className="text-[10px] font-black uppercase text-theme-text/40 mb-2">Debug Info (Admin Only)</h4>
                  <pre className="text-[8px] font-mono text-theme-text overflow-x-auto">
                    {JSON.stringify(adminStats, null, 2)}
                  </pre>
                  {error && (
                    <p className="text-[8px] font-bold text-retro-rose mt-2">Error: {error}</p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <i className={`${iconPrefix} fa-chart-line text-4xl text-theme-text/20 mb-4`}></i>
                <p className="text-xs font-black uppercase text-theme-text/40">Gagal memuat statistik.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'business' && (
          <div className="p-4 md:p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <h2 className="text-xl font-black uppercase italic tracking-tighter text-theme-text">Business Accounting</h2>
                  <p className="text-[10px] font-bold text-theme-text/50 uppercase">Professional Financial Management</p>
                </div>
                <button 
                  onClick={() => loadData()}
                  className="w-8 h-8 bg-theme-secondary border-2 border-theme-border rounded-lg flex items-center justify-center text-theme-text/40 hover:text-accent transition-colors"
                >
                  <i className={`${iconPrefix} fa-arrows-rotate ${loading ? 'fa-spin' : ''}`}></i>
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
                {[
                  { id: 'overview', label: 'Overview', icon: 'fa-chart-line' },
                  { id: 'ledger', label: 'General Ledger', icon: 'fa-book' },
                  { id: 'financials', label: 'Financials', icon: 'fa-file-invoice-dollar' },
                  { id: 'coa', label: 'COA', icon: 'fa-list-ol' }
                ].map(sub => (
                  <button
                    key={sub.id}
                    onClick={() => setBusinessSubTab(sub.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all flex items-center gap-2 whitespace-nowrap border-2 ${businessSubTab === sub.id ? 'bg-theme-text text-theme-card border-theme-text' : 'bg-theme-card text-theme-text/60 border-theme-border hover:bg-theme-secondary'}`}
                  >
                    <i className={`${iconPrefix} ${sub.icon}`}></i>
                    {sub.label}
                  </button>
                ))}
              </div>
              <button 
                onClick={() => { setEditingBizTx(null); setShowBizModal(true); }}
                className="px-4 py-2 bg-accent text-white border-2 border-theme-border rounded-xl text-[10px] font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                <i className={`${iconPrefix} fa-plus mr-2`}></i> Add Entry
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-64">
                <i className={`${iconPrefix} fa-spinner fa-spin text-4xl text-accent`}></i>
              </div>
            ) : (
              <div className="space-y-6">
                {businessSubTab === 'overview' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-2 space-y-6">
                      {/* Quick Stats */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-emerald-500 border-2 border-theme-border p-4 rounded-2xl shadow-theme text-white">
                          <p className="text-[10px] font-black uppercase opacity-80 mb-1">Net Income</p>
                          <p className="text-2xl font-black">Rp {businessFinancials?.summary?.netIncome?.toLocaleString() || 0}</p>
                        </div>
                        <div className="bg-theme-card border-2 border-theme-border p-4 rounded-2xl shadow-theme">
                          <p className="text-[10px] font-black uppercase opacity-50 mb-1 text-theme-text">Total Assets</p>
                          <p className="text-2xl font-black text-theme-text">Rp {businessFinancials?.summary?.totalAssets?.toLocaleString() || 0}</p>
                        </div>
                      </div>

                      {/* Recent Journal Entries */}
                      <div className="bg-theme-card border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg">
                        <div className="p-5 border-b-2 border-theme-border bg-theme-secondary">
                          <h3 className="text-xs font-black uppercase italic tracking-widest text-theme-text">Recent Journal Entries</h3>
                        </div>
                        <div className="overflow-x-auto scrollbar-hide">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-theme-text text-theme-card uppercase text-[9px] font-black italic tracking-widest">
                              <tr>
                                <th className="p-4 border-r border-theme-card/20">Date</th>
                                <th className="p-4 border-r border-theme-card/20">Description</th>
                                <th className="p-4">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y-2 divide-theme-border/10">
                              {businessLedger.slice(0, 5).map(entry => (
                                <tr key={entry.id} className="hover:bg-theme-secondary/5 transition-colors">
                                  <td className="p-4 border-r-2 border-theme-border/10 text-[9px] font-mono text-theme-text">
                                    {new Date(entry.date).toLocaleDateString()}
                                  </td>
                                  <td className="p-4 border-r-2 border-theme-border/10 text-[9px] font-bold text-theme-text">
                                    {entry.description}
                                  </td>
                                  <td className="p-4 text-[9px] font-black font-mono text-theme-text">
                                    Rp {entry.amount.toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      {/* Balance Status */}
                      <div className={`p-6 border-2 border-theme-border rounded-[2.5rem] shadow-theme-lg ${businessFinancials?.summary?.isBalanced ? 'bg-emerald-500 text-white' : 'bg-retro-rose text-white'}`}>
                        <div className="flex items-center gap-4 mb-2">
                          <i className={`${iconPrefix} ${businessFinancials?.summary?.isBalanced ? 'fa-check-circle' : 'fa-triangle-exclamation'} text-2xl`}></i>
                          <h3 className="text-sm font-black uppercase italic tracking-tighter">Ledger Balance</h3>
                        </div>
                        <p className="text-[10px] font-bold opacity-80 uppercase">
                          {businessFinancials?.summary?.isBalanced ? 'All accounts are balanced' : 'Discrepancy detected in ledger'}
                        </p>
                      </div>

                      {/* Chart of Accounts Summary */}
                      <div className="bg-theme-card border-2 border-theme-border p-6 rounded-[2.5rem] shadow-theme-lg">
                        <h3 className="text-xs font-black uppercase italic tracking-widest text-theme-text mb-4">Account Summary</h3>
                        <div className="space-y-3">
                          {[
                            { label: 'Revenue', value: businessFinancials?.summary?.totalRevenue, color: 'text-emerald-600' },
                            { label: 'Expenses', value: businessFinancials?.summary?.totalExpenses, color: 'text-retro-rose' },
                            { label: 'Liabilities', value: businessFinancials?.summary?.totalLiabilities, color: 'text-amber-600' }
                          ].map(item => (
                            <div key={item.label} className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase text-theme-text/60">{item.label}</span>
                              <span className={`text-[10px] font-black ${item.color}`}>Rp {item.value?.toLocaleString() || 0}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {businessSubTab === 'ledger' && (
                  <div className="border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg bg-theme-card">
                    <div className="overflow-x-auto scrollbar-hide">
                      <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead className="bg-theme-text text-theme-card uppercase text-[10px] font-black italic tracking-widest">
                          <tr>
                            <th className="p-5 border-r border-theme-card/20">Date</th>
                            <th className="p-5 border-r border-theme-card/20">Description</th>
                            <th className="p-5 border-r border-theme-card/20">Debit Account</th>
                            <th className="p-5 border-r border-theme-card/20">Credit Account</th>
                            <th className="p-5">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y-2 divide-theme-border/10">
                          {businessLedger.length > 0 ? (
                            businessLedger.map(entry => (
                              <tr key={entry.id} className="hover:bg-theme-secondary/5 transition-colors">
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-mono text-theme-text">
                                  {new Date(entry.date).toLocaleDateString()}
                                </td>
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-bold text-theme-text">
                                  {entry.description}
                                </td>
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-black uppercase text-emerald-600">
                                  {entry.debit_account_id}
                                </td>
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-black uppercase text-retro-rose">
                                  {entry.credit_account_id}
                                </td>
                                <td className="p-5 text-[10px] font-black font-mono text-theme-text">
                                  Rp {entry.amount.toLocaleString()}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={5} className="p-20 text-center">
                                <p className="text-xs font-black uppercase text-theme-text/40 tracking-widest">No ledger entries found</p>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {businessSubTab === 'financials' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Balance Sheet */}
                    <div className="bg-theme-card border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg">
                      <div className="p-5 border-b-2 border-theme-border bg-theme-secondary">
                        <h3 className="text-xs font-black uppercase italic tracking-widest text-theme-text">Balance Sheet</h3>
                      </div>
                      <div className="p-6 space-y-6">
                        <section>
                          <h4 className="text-[10px] font-black uppercase text-theme-text/40 mb-3">Assets</h4>
                          <div className="space-y-2">
                            {businessFinancials?.assets.map((a: any) => (
                              <div key={a.id} className="flex justify-between text-xs font-bold text-theme-text">
                                <span>{a.name}</span>
                                <span>Rp {a.balance.toLocaleString()}</span>
                              </div>
                            ))}
                            <div className="pt-2 border-t-2 border-theme-border/10 flex justify-between text-xs font-black text-emerald-600">
                              <span>Total Assets</span>
                              <span>Rp {businessFinancials?.summary.totalAssets.toLocaleString()}</span>
                            </div>
                          </div>
                        </section>
                        <section>
                          <h4 className="text-[10px] font-black uppercase text-theme-text/40 mb-3">Liabilities & Equity</h4>
                          <div className="space-y-2">
                            {businessFinancials?.liabilities.map((l: any) => (
                              <div key={l.id} className="flex justify-between text-xs font-bold text-theme-text">
                                <span>{l.name}</span>
                                <span>Rp {l.balance.toLocaleString()}</span>
                              </div>
                            ))}
                            {businessFinancials?.equity.map((e: any) => (
                              <div key={e.id} className="flex justify-between text-xs font-bold text-theme-text">
                                <span>{e.name}</span>
                                <span>Rp {e.balance.toLocaleString()}</span>
                              </div>
                            ))}
                            <div className="pt-2 border-t-2 border-theme-border/10 flex justify-between text-xs font-black text-retro-rose">
                              <span>Total Liabilities & Equity</span>
                              <span>Rp {(businessFinancials?.summary.totalLiabilities + businessFinancials?.summary.totalEquity).toLocaleString()}</span>
                            </div>
                          </div>
                        </section>
                      </div>
                    </div>

                    {/* Income Statement */}
                    <div className="bg-theme-card border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg">
                      <div className="p-5 border-b-2 border-theme-border bg-theme-secondary">
                        <h3 className="text-xs font-black uppercase italic tracking-widest text-theme-text">Income Statement</h3>
                      </div>
                      <div className="p-6 space-y-6">
                        <section>
                          <h4 className="text-[10px] font-black uppercase text-theme-text/40 mb-3">Revenue</h4>
                          <div className="space-y-2">
                            {businessFinancials?.revenue.map((r: any) => (
                              <div key={r.id} className="flex justify-between text-xs font-bold text-theme-text">
                                <span>{r.name}</span>
                                <span>Rp {r.balance.toLocaleString()}</span>
                              </div>
                            ))}
                            <div className="pt-2 border-t-2 border-theme-border/10 flex justify-between text-xs font-black text-emerald-600">
                              <span>Total Revenue</span>
                              <span>Rp {businessFinancials?.summary.totalRevenue.toLocaleString()}</span>
                            </div>
                          </div>
                        </section>
                        <section>
                          <h4 className="text-[10px] font-black uppercase text-theme-text/40 mb-3">Expenses</h4>
                          <div className="space-y-2">
                            {businessFinancials?.expenses.map((e: any) => (
                              <div key={e.id} className="flex justify-between text-xs font-bold text-theme-text">
                                <span>{e.name}</span>
                                <span>Rp {e.balance.toLocaleString()}</span>
                              </div>
                            ))}
                            <div className="pt-2 border-t-2 border-theme-border/10 flex justify-between text-xs font-black text-retro-rose">
                              <span>Total Expenses</span>
                              <span>Rp {businessFinancials?.summary.totalExpenses.toLocaleString()}</span>
                            </div>
                          </div>
                        </section>
                        <div className="pt-4 border-t-2 border-theme-border flex justify-between items-center">
                          <span className="text-xs font-black uppercase text-theme-text">Net Income</span>
                          <span className={`text-lg font-black ${businessFinancials?.summary.netIncome >= 0 ? 'text-emerald-600' : 'text-retro-rose'}`}>
                            Rp {businessFinancials?.summary.netIncome.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {businessSubTab === 'coa' && (
                  <div className="border-2 border-theme-border rounded-[2.5rem] overflow-hidden shadow-theme-lg bg-theme-card">
                    <div className="overflow-x-auto scrollbar-hide">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-theme-text text-theme-card uppercase text-[10px] font-black italic tracking-widest">
                          <tr>
                            <th className="p-5 border-r border-theme-card/20">Code</th>
                            <th className="p-5 border-r border-theme-card/20">Account Name</th>
                            <th className="p-5 border-r border-theme-card/20">Type</th>
                            <th className="p-5">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y-2 divide-theme-border/10">
                          {businessFinancials ? (
                            [...businessFinancials.assets, ...businessFinancials.liabilities, ...businessFinancials.equity, ...businessFinancials.revenue, ...businessFinancials.expenses].map((acc: any) => (
                              <tr key={acc.id} className="hover:bg-theme-secondary/5 transition-colors">
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-mono font-black text-theme-text">
                                  {acc.id}
                                </td>
                                <td className="p-5 border-r-2 border-theme-border/10 text-[10px] font-bold text-theme-text">
                                  {acc.name}
                                </td>
                                <td className="p-5 border-r-2 border-theme-border/10">
                                  <span className="px-2 py-1 rounded-lg text-[8px] font-black uppercase border-2 border-theme-border bg-theme-secondary text-theme-text">
                                    {acc.type}
                                  </span>
                                </td>
                                <td className="p-5 text-[10px] font-bold text-theme-text/60">
                                  {acc.description}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="p-10 text-center text-[10px] font-bold text-theme-text/40">
                                No accounts found. Please run SQL setup.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'api_keys' && (
          <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black uppercase italic tracking-tighter text-theme-text">API Keys Management</h2>
                <p className="text-[10px] font-bold text-theme-text/50 uppercase">Configure keys for Free and Paid users</p>
              </div>
              <button 
                onClick={async () => {
                  setApiSaving(true);
                  setApiSuccess('');
                  try {
                    const { adminApiService } = await import('../services/adminApiService');
                    await adminApiService.saveApiKeys(apiConfig);
                    setApiSuccess('Saved successfully!');
                    setTimeout(() => setApiSuccess(''), 3000);
                  } catch (err: any) {
                    alert('Save failed: ' + err.message);
                  } finally {
                    setApiSaving(false);
                  }
                }}
                disabled={apiSaving || !apiConfig}
                className="px-6 py-3 bg-accent text-white border-2 border-theme-border rounded-xl text-xs font-black uppercase shadow-theme-sm active:translate-x-0.5 active:translate-y-0.5 transition-all disabled:opacity-50"
              >
                {apiSaving ? <i className="fa-solid fa-spinner fa-spin mr-2"></i> : <i className="fa-solid fa-floppy-disk mr-2"></i>}
                Save Configuration
              </button>
            </div>
            
            {apiSuccess && (
              <div className="p-3 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-xl text-emerald-600 font-bold text-xs flex items-center gap-2">
                <i className="fa-solid fa-circle-check"></i> {apiSuccess}
              </div>
            )}

            {!apiConfig ? (
               <div className="p-10 text-center text-theme-text/50 font-bold text-xs">Loading config...</div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Free Tier */}
                <div className="bg-theme-card border-2 border-theme-border p-6 rounded-3xl shadow-theme-sm space-y-4">
                  <div className="flex items-center gap-3 border-b-2 border-theme-border/50 pb-4">
                    <div className="w-10 h-10 bg-theme-bg rounded-xl flex items-center justify-center text-theme-text/50"><i className="fa-solid fa-user"></i></div>
                    <div>
                      <h3 className="text-sm font-black uppercase text-theme-text">Free Tier</h3>
                      <p className="text-[9px] font-bold text-theme-text/50">Uses AI Studio free tier keys</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Gemini API Key</label>
                      <input type="password" value={apiConfig.free.geminiApiKey} onChange={e => setApiConfig({...apiConfig, free: {...apiConfig.free, geminiApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="AIzaSy..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Groq API Key (Fallback)</label>
                      <input type="password" value={apiConfig.free.groqApiKey} onChange={e => setApiConfig({...apiConfig, free: {...apiConfig.free, groqApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="gsk_..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">OpenRouter API Key (Fallback)</label>
                      <input type="password" value={apiConfig.free.openRouterApiKey} onChange={e => setApiConfig({...apiConfig, free: {...apiConfig.free, openRouterApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="sk-or-v1-..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Cohere API Key (Fallback)</label>
                      <input type="password" value={apiConfig.free.cohereApiKey} onChange={e => setApiConfig({...apiConfig, free: {...apiConfig.free, cohereApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="..." />
                    </div>
                  </div>
                </div>

                {/* Paid Tier */}
                <div className="bg-theme-card border-2 border-theme-border p-6 rounded-3xl shadow-theme-sm space-y-4">
                  <div className="flex items-center gap-3 border-b-2 border-theme-border/50 pb-4">
                    <div className="w-10 h-10 bg-retro-yellow rounded-xl flex items-center justify-center text-retro-black"><i className="fa-solid fa-crown"></i></div>
                    <div>
                      <h3 className="text-sm font-black uppercase text-theme-text">Paid Tier (Pro)</h3>
                      <p className="text-[9px] font-bold text-theme-text/50">Uses paid tier keys for better limits</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Gemini API Key</label>
                      <input type="password" value={apiConfig.paid.geminiApiKey} onChange={e => setApiConfig({...apiConfig, paid: {...apiConfig.paid, geminiApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="AIzaSy..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Groq API Key (Fallback)</label>
                      <input type="password" value={apiConfig.paid.groqApiKey} onChange={e => setApiConfig({...apiConfig, paid: {...apiConfig.paid, groqApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="gsk_..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">OpenRouter API Key (Fallback)</label>
                      <input type="password" value={apiConfig.paid.openRouterApiKey} onChange={e => setApiConfig({...apiConfig, paid: {...apiConfig.paid, openRouterApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="sk-or-v1-..." />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase opacity-60 mb-1 block">Cohere API Key (Fallback)</label>
                      <input type="password" value={apiConfig.paid.cohereApiKey} onChange={e => setApiConfig({...apiConfig, paid: {...apiConfig.paid, cohereApiKey: e.target.value}})} className="w-full bg-theme-bg border-2 border-theme-border rounded-xl p-2.5 text-xs font-bold" placeholder="..." />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Business Transaction Modal */}
      {showBizModal && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-theme-card border-2 border-theme-border rounded-[2.5rem] shadow-theme-lg w-full max-w-md overflow-hidden"
          >
            <div className="p-6 border-b-2 border-theme-border bg-theme-secondary flex items-center justify-between">
              <h3 className="text-lg font-black uppercase italic tracking-tighter text-theme-text">
                {editingBizTx ? 'Edit Transaction' : 'New Business Transaction'}
              </h3>
              <button onClick={() => setShowBizModal(false)} className="text-theme-text/40 hover:text-retro-rose">
                <i className={`${iconPrefix} fa-xmark text-xl`}></i>
              </button>
            </div>
            <form 
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const type = formData.get('type') as string;
                const tx = {
                  id: editingBizTx?.id,
                  description: formData.get('description'),
                  amount: Number(formData.get('amount')),
                  category: formData.get('category'),
                  type: type,
                  date: formData.get('date') || new Date().toISOString(),
                  // For the ledger entry:
                  debit_account_id: type === 'income' ? '1010' : formData.get('account_id'),
                  credit_account_id: type === 'income' ? formData.get('account_id') : '1010'
                };
                try {
                  setLoading(true);
                  await financeService.saveBusinessTransaction(tx);
                  setShowBizModal(false);
                  loadData();
                } catch (err: any) {
                  alert("Error: " + err.message);
                } finally {
                  setLoading(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Description</label>
                <input 
                  name="description" 
                  defaultValue={editingBizTx?.description}
                  placeholder="e.g., Server Hosting Fee"
                  required
                  className="w-full bg-theme-secondary border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text focus:outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Amount</label>
                  <input 
                    name="amountView" 
                    type="text"
                    defaultValue={editingBizTx ? formatValue(editingBizTx.amount) : ''}
                    onChange={(e) => {
                      e.target.value = formatValue(unformatValue(e.target.value));
                      // We need to keep a hidden input with the real value for FormData extraction
                      const hiddenInput = e.target.parentElement?.querySelector('input[name="amount"]') as HTMLInputElement;
                      if (hiddenInput) hiddenInput.value = unformatValue(e.target.value);
                    }}
                    placeholder="Amount (e.g. 50000)"
                    required
                    className="w-full bg-theme-secondary hover:bg-theme-secondary/80 border-2 border-theme-border hover:border-accent focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none rounded-xl p-3 text-xs font-mono font-bold text-theme-text transition-all"
                  />
                  <input type="hidden" name="amount" defaultValue={editingBizTx?.amount || ''} />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Type</label>
                  <select 
                    name="type" 
                    defaultValue={editingBizTx?.type || 'expense'}
                    className="w-full bg-theme-secondary border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text focus:outline-none focus:border-accent"
                  >
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Account (COA)</label>
                <select 
                  name="account_id" 
                  required
                  className="w-full bg-theme-secondary border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text focus:outline-none focus:border-accent"
                >
                  <optgroup label="Revenue (Income)">
                    {businessFinancials?.revenue?.map((acc: any) => (
                      <option key={acc.id} value={acc.id}>{acc.id} - {acc.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Expenses">
                    {businessFinancials?.expenses?.map((acc: any) => (
                      <option key={acc.id} value={acc.id}>{acc.id} - {acc.name}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Other Accounts">
                    {businessFinancials?.liabilities?.map((acc: any) => (
                      <option key={acc.id} value={acc.id}>{acc.id} - {acc.name}</option>
                    ))}
                    {businessFinancials?.equity?.map((acc: any) => (
                      <option key={acc.id} value={acc.id}>{acc.id} - {acc.name}</option>
                    ))}
                    {businessFinancials?.assets?.filter((a: any) => a.id !== '1010').map((acc: any) => (
                      <option key={acc.id} value={acc.id}>{acc.id} - {acc.name}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Category (Tag)</label>
                <input 
                  name="category" 
                  defaultValue={editingBizTx?.category || 'Operational'}
                  required
                  className="w-full bg-theme-secondary border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase opacity-50 mb-1 block text-theme-text">Date</label>
                <input 
                  name="date" 
                  type="date"
                  defaultValue={editingBizTx?.date ? new Date(editingBizTx.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}
                  className="w-full bg-theme-secondary border-2 border-theme-border rounded-xl p-3 text-xs font-bold text-theme-text focus:outline-none focus:border-accent"
                />
              </div>
              <button 
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-accent text-white border-2 border-theme-border rounded-2xl text-xs font-black uppercase shadow-theme active:translate-x-0.5 active:translate-y-0.5 transition-all disabled:opacity-50"
              >
                {loading ? 'Saving...' : (editingBizTx ? 'Update Transaction' : 'Save Transaction')}
              </button>
            </form>
          </motion.div>
        </div>
      )}
      </div>
  );
};

export default AdminDashboard;
