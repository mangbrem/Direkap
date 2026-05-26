import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

interface AppPortfolioProps {
  onBack: () => void;
  iconPrefix?: string;
}

const AppPortfolio: React.FC<AppPortfolioProps> = ({ onBack, iconPrefix = 'fa-solid' }) => {
  const portfolioRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const downloadPDF = async () => {
    setIsGenerating(true);
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2);
      let yPos = margin;

      const addText = (text: string, fontSize = 10, isBold = false, spacing = 5) => {
        pdf.setFontSize(fontSize);
        pdf.setFont('helvetica', isBold ? 'bold' : 'normal');
        
        const lines = pdf.splitTextToSize(text, contentWidth);
        
        // Check for page break
        if (yPos + (lines.length * (fontSize * 0.4)) > pdf.internal.pageSize.getHeight() - margin) {
          pdf.addPage();
          yPos = margin;
        }
        
        pdf.text(lines, margin, yPos);
        yPos += (lines.length * (fontSize * 0.4)) + spacing;
      };

      const addHeading = (text: string, level = 1) => {
        const sizes = [24, 18, 14, 12];
        const spacing = [10, 8, 6, 4];
        yPos += 5;
        addText(text.toUpperCase(), sizes[level - 1], true, spacing[level - 1]);
      };

      const addSeparator = () => {
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, yPos, pageWidth - margin, yPos);
        yPos += 10;
      };

      // --- DOCUMENT CONTENT ---
      addHeading('DIREKAPIN: THE ULTIMATE AI FINANCIAL ECOSYSTEM', 1);
      addText('Comprehensive System Documentation & Technical Blueprint v2.5', 12, true);
      addText(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 8);
      addSeparator();

      addHeading('1. MISSION & VISION', 2);
      addText('DIREKAPIN is not just an expense tracker; it is an AI Financial Strategist. Our mission is to democratize professional-grade financial management through a "Zero-Friction" interface. By combining Neo-Brutalism design principles with cutting-edge Large Language Models (LLMs), we transform the chore of bookkeeping into a proactive, intelligent conversation.');
      
      addHeading('2. CORE IDENTITY: THE NEO-BRUTALIST BRAIN', 2);
      addText('• Design Philosophy: Neo-Brutalism. High contrast, bold borders, and functional typography. This design choice prioritizes clarity and "honesty" in data presentation, removing the fluff of traditional corporate finance apps.');
      addText('• AI Persona: "Omni-Brain". A witty, proactive, and intelligent companion that understands financial context, not just numbers. It acts as a bridge between raw data and actionable strategy.');

      addHeading('3. FUNCTIONAL DEEP DIVE', 2);
      
      addHeading('3.1 Omni-Voice & Natural Language Processing (NLP)', 3);
      addText('The heart of DIREKAPIN is its conversational engine. Users can record transactions using natural language (Voice or Text).');
      addText('• Example: "Tadi pagi beli kopi 35rb pake GoPay"');
      addText('• AI Action: Automatically extracts Amount (35,000), Category (Food & Beverage), Account (GoPay), and Date (Today).');
      addText('• Context Awareness: The AI remembers previous context, allowing for follow-up questions like "How much have I spent on coffee this month?"');

      addHeading('3.2 Smart OCR & Computer Vision', 3);
      addText('DIREKAPIN uses advanced OCR to process physical receipts and digital invoices.');
      addText('• Extraction: Merchant name, individual line items, tax, service charges, and grand total.');
      addText('• Verification: The AI cross-references extracted data with existing categories and accounts, asking for user confirmation if data is ambiguous.');

      addHeading('3.3 Multi-Asset & Liability Management', 3);
      addText('A unified ledger for all financial instruments:');
      addText('• Liquid: Cash, Bank Accounts (BCA, Mandiri, etc.), E-Wallets (GoPay, OVO, Dana).');
      addText('• Assets: Gold, Stocks, Crypto, Mutual Funds, Real Estate.');
      addText('• Liabilities: Credit Cards, Personal Loans, Paylater, and Mortgages.');
      addText('• Net Worth Calculation: Real-time aggregation of (Total Assets - Total Liabilities).');

      addHeading('3.4 Smart Budgeting & Proactive Alerts', 3);
      addText('• Category Limits: Set monthly spending caps for specific categories.');
      addText('• AI Monitoring: The Omni-Brain monitors spending patterns and sends alerts when a user is approaching 80% or 100% of their budget.');
      addText('• Dynamic Reset: Budgets can be configured to reset on any day of the month (e.g., payday).');

      addHeading('3.5 Recurring Transactions & Subscriptions', 3);
      addText('• Automation: Schedule fixed expenses (Netflix, Rent, Insurance) or income (Salary).');
      addText('• Smart Detection: The AI can identify recurring patterns in transaction history and suggest setting them up as automated routines.');

      addHeading('4. THE AI "OMNI-BRAIN" ARCHITECTURE', 2);
      addText('The AI is implemented as a "Reasoning Agent" with access to a suite of specialized tools.');

      addHeading('4.1 Available AI Tools (Function Calling)', 3);
      addText('• recordTransaction: Creates new entries in the ledger.');
      addText('• getTransactions: Queries historical data with complex filters.');
      addText('• getFinancialSummary: Aggregates balances and flows.');
      addText('• applyDashboardFilter: Manipulates the UI dashboard state.');
      addText('• navigateTo: Guides the user through different app modules.');
      addText('• requestReport: Generates on-demand financial health reports.');
      addText('• updateUserMemory: Updates the AI\'s long-term understanding of the user.');
      addText('• updateAppSettings: Modifies app configuration (Language, Theme, etc.).');

      addHeading('4.2 Long-Term Memory & Personality', 3);
      addText('The Omni-Brain maintains a "User Memory" profile including:');
      addText('• Personality: (e.g., "Frugal Architect", "Impulsive Spender").');
      addText('• Habits: (e.g., "Always buys coffee at 9 AM", "Big spender on weekends").');
      addText('• Preferences: (e.g., "Prefers cash for small transactions", "Hates the \'Misc\' category").');

      addHeading('5. TECHNICAL SPECIFICATIONS', 2);
      
      addHeading('5.1 The Stack', 3);
      addText('• Frontend: React 19 (Latest), Vite (Build Tool), Tailwind CSS (Styling), Framer Motion (Animations), Recharts (Data Viz).');
      addText('• Backend: Node.js with Express (Server-side logic & AI Proxy).');
      addText('• Database: Firebase Firestore with Real-time Security Rules.');
      addText('• AI Engine: Google Gemini 3.1 Pro (Reasoning) & Flash (Speed).');
      addText('• Deployment: Cloud Run / Vercel.');

      addHeading('5.2 Data Models (Schema)', 3);
      addText('• Transaction: id, description, amount, type (income/expense/transfer), category, accountId, targetAccountId, date, userId.');
      addText('• Account: id, name, type (cash/bank/etc), balance, userId.');
      addText('• Budget: category, limit, userId.');
      addText('• Recurring: id, description, amount, frequency, category, accountId, type, startDate, nextExecution, isActive.');
      addText('• AuditLog: id, userId, action, description, timestamp.');

      addHeading('6. USER JOURNEY & WORKFLOWS', 2);
      
      addHeading('6.1 Onboarding Phase', 3);
      addText('1. Authentication via Google or Email.');
      addText('2. Financial House Setup: User defines their accounts and initial balances.');
      addText('3. Budget Definition: User sets limits for core spending categories.');
      addText('4. Tutorial: AI-guided tour of the Omni-Voice and Dashboard features.');

      addHeading('6.2 The Daily Loop', 3);
      addText('1. Capture: User records via Voice, Chat, or OCR.');
      addText('2. Process: AI parses the input and calls the appropriate tool.');
      addText('3. Update: Real-time UI update of balances and budget progress.');
      addText('4. Insight: AI provides a quick comment or tip based on the transaction.');

      addHeading('6.3 The Monthly Strategy', 3);
      addText('1. Analysis: AI reviews the entire month\'s data.');
      addText('2. Reporting: Generation of the "Monthly Health Report" with a Health Score (0-100).');
      addText('3. Optimization: AI suggests specific changes for the next month (e.g., "Reduce dining out by 15% to reach your savings goal").');

      addHeading('7. SECURITY & TRANSPARENCY', 2);
      addText('• Audit Logging: Every single modification to the database is logged with a timestamp and description, accessible via the Dashboard.');
      addText('• Data Portability: Users can export their data to JSON or Google Sheets at any time.');
      addText('• Privacy: All AI processing is done via secure API proxies, ensuring API keys are never exposed to the client.');

      addHeading('8. ROADMAP (FUTURE CAPABILITIES)', 2);
      addText('• Q2 2026: Automated Bank Statement Import (PDF/CSV parsing).');
      addText('• Q3 2026: Collaborative "Family Brain" for shared household finances.');
      addText('• Q4 2026: AI-Driven Investment Portfolio Rebalancing recommendations.');

      addSeparator();
      addText('DOCUMENT END', 10, true);
      addText('DIREKAPIN ECOSYSTEM - CONFIDENTIAL TECHNICAL REFERENCE', 8);
      addText('Proprietary AI Financial Logic © 2026', 8);

      pdf.save('DIREKAPIN_Full_System_Blueprint.pdf');
    } catch (error) {
      console.error('PDF Generation failed:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-retro-cream font-sans text-retro-black selection:bg-retro-indigo selection:text-white pb-20">
      {/* Header - Fixed */}
      <header className="sticky top-0 z-50 bg-retro-cream border-b-2 border-retro-black px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-retro-yellow border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
            <i className={`${iconPrefix} fa-brain text-xl`}></i>
          </div>
          <span className="text-xl font-black uppercase tracking-tighter">direkapin system documentation</span>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={downloadPDF}
            disabled={isGenerating}
            className="px-4 py-2 bg-retro-indigo text-white border-2 border-retro-black rounded-xl text-[10px] font-black uppercase tracking-widest shadow-[3px_3px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all disabled:opacity-50"
          >
            <i className={`${iconPrefix} ${isGenerating ? 'fa-spinner fa-spin' : 'fa-file-pdf'} mr-2`}></i>
            {isGenerating ? 'Generating...' : 'Download PDF'}
          </button>
          <button 
            onClick={() => {
              window.history.pushState({}, '', '/');
              onBack();
            }}
            className="px-4 py-2 bg-white border-2 border-retro-black rounded-xl text-[10px] font-black uppercase tracking-widest shadow-[3px_3px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
          >
            <i className={`${iconPrefix} fa-arrow-left mr-2`}></i>
            Back to Home
          </button>
        </div>
      </header>

      <div ref={portfolioRef} className="bg-retro-cream p-12">
        <main className="max-w-5xl mx-auto space-y-24">
          {/* Intro Section */}
          <section className="space-y-8">
            <div className="inline-block px-4 py-2 bg-retro-indigo text-white border-2 border-retro-black rounded-full text-[10px] font-black uppercase tracking-widest shadow-[4px_4px_0px_0px_#000]">
              🚀 Technical & Functional Blueprint v2.0
            </div>
            <h1 className="text-6xl md:text-8xl font-black uppercase leading-[0.9] tracking-tighter">
              The Complete<br />
              <span className="text-retro-indigo">Ecosystem</span>
            </h1>
            <div className="grid md:grid-cols-3 gap-8 pt-8">
              <div className="p-6 bg-white border-2 border-retro-black rounded-2xl shadow-[6px_6px_0px_0px_#000]">
                <h4 className="font-black uppercase text-xs mb-2">App Name</h4>
                <p className="text-2xl font-black italic">DIREKAPIN</p>
              </div>
              <div className="p-6 bg-white border-2 border-retro-black rounded-2xl shadow-[6px_6px_0px_0px_#000]">
                <h4 className="font-black uppercase text-xs mb-2">Core Identity</h4>
                <p className="text-lg font-black uppercase leading-tight">AI Financial Strategist & Tracker</p>
              </div>
              <div className="p-6 bg-white border-2 border-retro-black rounded-2xl shadow-[6px_6px_0px_0px_#000]">
                <h4 className="font-black uppercase text-xs mb-2">Target Audience</h4>
                <p className="text-lg font-black uppercase leading-tight">Individuals & Small Business Owners</p>
              </div>
            </div>
            <p className="text-xl font-bold text-slate-600 leading-relaxed pt-4">
              DIREKAPIN is a sophisticated AI-driven financial management platform that transforms raw data into actionable intelligence. It eliminates the friction of traditional bookkeeping through advanced natural language processing and computer vision.
            </p>
          </section>

          {/* Detailed Workflows */}
          <section className="space-y-12">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-retro-indigo border-2 border-retro-black rounded-2xl flex items-center justify-center text-white shadow-[4px_4px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-route text-xl`}></i>
              </div>
              <h2 className="text-4xl font-black uppercase tracking-tighter">User Journey & Workflows</h2>
            </div>

            <div className="space-y-16">
              {/* Flow 1 */}
              <div className="relative pl-12 border-l-8 border-retro-indigo/20">
                <div className="absolute -left-6 top-0 w-12 h-12 bg-retro-indigo border-2 border-retro-black rounded-full flex items-center justify-center text-white font-black">1</div>
                <h3 className="text-2xl font-black uppercase mb-4">Onboarding & Setup</h3>
                <div className="bg-white border-2 border-retro-black p-8 rounded-[40px] shadow-[8px_8px_0px_0px_#000] space-y-4">
                  <p className="text-sm font-bold text-slate-600 leading-relaxed">
                    Users start by defining their financial structure. This includes:
                  </p>
                  <ul className="grid sm:grid-cols-2 gap-4 text-xs font-black uppercase tracking-tight">
                    <li className="flex items-center space-x-2"><i className="fa-solid fa-check text-emerald-500"></i><span>Account Creation (Cash, Bank, E-Wallet)</span></li>
                    <li className="flex items-center space-x-2"><i className="fa-solid fa-check text-emerald-500"></i><span>Initial Balance Setting</span></li>
                    <li className="flex items-center space-x-2"><i className="fa-solid fa-check text-emerald-500"></i><span>Budget Allocation per Category</span></li>
                    <li className="flex items-center space-x-2"><i className="fa-solid fa-check text-emerald-500"></i><span>Recurring Transaction Setup</span></li>
                  </ul>
                </div>
              </div>

              {/* Flow 2 */}
              <div className="relative pl-12 border-l-8 border-retro-rose/20">
                <div className="absolute -left-6 top-0 w-12 h-12 bg-retro-rose border-2 border-retro-black rounded-full flex items-center justify-center text-white font-black">2</div>
                <h3 className="text-2xl font-black uppercase mb-4">The Recording Loop</h3>
                <div className="bg-white border-2 border-retro-black p-8 rounded-[40px] shadow-[8px_8px_0px_0px_#000] space-y-4">
                  <p className="text-sm font-bold text-slate-600 leading-relaxed">
                    The core daily interaction. Users record data via three primary methods:
                  </p>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-slate-50 border-2 border-retro-black rounded-2xl">
                      <h5 className="font-black uppercase text-[10px] mb-2 text-retro-indigo">Conversational</h5>
                      <p className="text-[10px] font-bold text-slate-500">"Tadi pagi beli kopi 35rb pakai GoPay"</p>
                    </div>
                    <div className="p-4 bg-slate-50 border-2 border-retro-black rounded-2xl">
                      <h5 className="font-black uppercase text-[10px] mb-2 text-retro-rose">Visual (OCR)</h5>
                      <p className="text-[10px] font-bold text-slate-500">Snapping a photo of a supermarket receipt.</p>
                    </div>
                    <div className="p-4 bg-slate-50 border-2 border-retro-black rounded-2xl">
                      <h5 className="font-black uppercase text-[10px] mb-2 text-retro-yellow">Voice Command</h5>
                      <p className="text-[10px] font-bold text-slate-500">"Catat pengeluaran bensin 200rb dari Mandiri"</p>
                    </div>
                  </div>
                  <p className="text-[10px] font-black uppercase text-retro-indigo italic pt-2">
                    AI automatically parses: Amount, Category, Account, Date, and Description.
                  </p>
                </div>
              </div>

              {/* Flow 3 */}
              <div className="relative pl-12 border-l-8 border-retro-yellow/20">
                <div className="absolute -left-6 top-0 w-12 h-12 bg-retro-yellow border-2 border-retro-black rounded-full flex items-center justify-center text-retro-black font-black">3</div>
                <h3 className="text-2xl font-black uppercase mb-4">Analysis & Strategy</h3>
                <div className="bg-white border-2 border-retro-black p-8 rounded-[40px] shadow-[8px_8px_0px_0px_#000] space-y-4">
                  <p className="text-sm font-bold text-slate-600 leading-relaxed">
                    After data is collected, the AI performs deep analysis:
                  </p>
                  <div className="space-y-3">
                    <div className="flex items-start space-x-3">
                      <div className="w-2 h-2 rounded-full bg-retro-indigo mt-1.5"></div>
                      <p className="text-xs font-bold text-slate-700"><strong>Pattern Recognition:</strong> Identifies if you're spending more than usual on specific categories.</p>
                    </div>
                    <div className="flex items-start space-x-3">
                      <div className="w-2 h-2 rounded-full bg-retro-indigo mt-1.5"></div>
                      <p className="text-xs font-bold text-slate-700"><strong>Projections:</strong> Forecasts end-of-month balance based on current burn rate.</p>
                    </div>
                    <div className="flex items-start space-x-3">
                      <div className="w-2 h-2 rounded-full bg-retro-indigo mt-1.5"></div>
                      <p className="text-xs font-bold text-slate-700"><strong>Strategy Generation:</strong> Suggests specific cuts or savings goals to meet financial targets.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Technical Architecture */}
          <section className="space-y-12">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-retro-black border-2 border-retro-black rounded-2xl flex items-center justify-center text-white shadow-[4px_4px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-code text-xl`}></i>
              </div>
              <h2 className="text-4xl font-black uppercase tracking-tighter">Technical Architecture</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              <div className="bg-retro-black text-white p-8 rounded-[40px] border-2 border-retro-black space-y-6">
                <h4 className="text-xl font-black uppercase text-retro-yellow">Frontend Stack</h4>
                <ul className="space-y-3 text-xs font-bold opacity-80">
                  <li className="flex justify-between"><span>Framework</span><span className="text-retro-yellow">React 19 (Vite)</span></li>
                  <li className="flex justify-between"><span>Styling</span><span className="text-retro-yellow">Tailwind CSS v3</span></li>
                  <li className="flex justify-between"><span>Animations</span><span className="text-retro-yellow">Framer Motion</span></li>
                  <li className="flex justify-between"><span>Charts</span><span className="text-retro-yellow">Recharts</span></li>
                  <li className="flex justify-between"><span>Icons</span><span className="text-retro-yellow">Lucide & FontAwesome</span></li>
                </ul>
              </div>
              <div className="bg-retro-black text-white p-8 rounded-[40px] border-2 border-retro-black space-y-6">
                <h4 className="text-xl font-black uppercase text-retro-indigo">Backend & AI</h4>
                <ul className="space-y-3 text-xs font-bold opacity-80">
                  <li className="flex justify-between"><span>Database</span><span className="text-retro-indigo">Firebase Firestore</span></li>
                  <li className="flex justify-between"><span>Auth</span><span className="text-retro-indigo">Firebase Auth (Google)</span></li>
                  <li className="flex justify-between"><span>AI Model</span><span className="text-retro-indigo">Gemini 3.1 Pro / Flash</span></li>
                  <li className="flex justify-between"><span>Server</span><span className="text-retro-indigo">Express.js (Node.js)</span></li>
                  <li className="flex justify-between"><span>Storage</span><span className="text-retro-indigo">Firebase Storage</span></li>
                </ul>
              </div>
            </div>
          </section>

          {/* Feature Deep Dive */}
          <section className="space-y-12">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-retro-yellow border-2 border-retro-black rounded-2xl flex items-center justify-center text-retro-black shadow-[4px_4px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-magnifying-glass-chart text-xl`}></i>
              </div>
              <h2 className="text-4xl font-black uppercase tracking-tighter">Feature Deep Dive</h2>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { title: "AI Dashboard Filtering", desc: "AI can directly manipulate the dashboard view. Example: 'Show me all food expenses over 100k last month'." },
                { title: "Audit Logging", desc: "Every transaction change is logged with 'Before' and 'After' states for complete transparency." },
                { title: "Multi-Currency Ready", desc: "Configurable currency settings (IDR, USD, etc.) with localized formatting." },
                { title: "Subscription Management", desc: "Tracks recurring payments and notifies users before they occur." },
                { title: "Financial Health Score", desc: "Real-time calculation of savings rate, net worth, and debt-to-income ratio." },
                { title: "Pro Reporting", desc: "Professional-grade accounting reports including Balance Sheets and P&L statements." }
              ].map((feat, i) => (
                <div key={i} className="p-6 bg-white border-2 border-retro-black rounded-2xl shadow-[4px_4px_0px_0px_#000]">
                  <h4 className="font-black uppercase text-xs mb-2 text-retro-indigo">{feat.title}</h4>
                  <p className="text-[10px] font-bold text-slate-500 leading-relaxed">{feat.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* AI Tools & Capabilities */}
          <section className="bg-retro-indigo text-white p-12 rounded-[60px] border-8 border-retro-black shadow-[20px_20px_0px_0px_#000] space-y-8">
            <h2 className="text-4xl font-black uppercase tracking-tighter">AI Toolset & Capabilities</h2>
            <p className="text-lg font-bold opacity-80 leading-relaxed">
              The AI is not just a chatbot; it's an operator with access to the following system tools:
            </p>
            <div className="grid sm:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center"><i className="fa-solid fa-terminal text-xs"></i></div>
                  <h4 className="font-black uppercase text-sm">applyDashboardFilter</h4>
                </div>
                <p className="text-[10px] opacity-70">Directly sets the filtering state of the FinancialDashboard component based on natural language queries.</p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center"><i className="fa-solid fa-compass text-xs"></i></div>
                  <h4 className="font-black uppercase text-sm">navigateTo</h4>
                </div>
                <p className="text-[10px] opacity-70">Switches the application mode between Chat, Dashboard, and Settings to guide the user.</p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center"><i className="fa-solid fa-file-invoice text-xs"></i></div>
                  <h4 className="font-black uppercase text-sm">requestReport</h4>
                </div>
                <p className="text-[10px] opacity-70">Triggers the generation of a MonthlyReport and opens the report modal for the user.</p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center"><i className="fa-solid fa-user-gear text-xs"></i></div>
                  <h4 className="font-black uppercase text-sm">updateAppSettings</h4>
                </div>
                <p className="text-[10px] opacity-70">Modifies user preferences, profile information, and system settings directly.</p>
              </div>
            </div>
          </section>

          {/* Advantages & Benefits Summary */}
          <section className="grid md:grid-cols-2 gap-12">
            <div className="space-y-8">
              <h2 className="text-4xl font-black uppercase tracking-tighter text-retro-indigo">Key Advantages</h2>
              <div className="space-y-4">
                {[
                  { t: "Zero Friction", d: "Record transactions in < 3 seconds via voice or image." },
                  { t: "Deep Context", d: "AI remembers your past habits and preferences." },
                  { t: "Visual Clarity", d: "Complex data simplified into high-impact brutalist UI." },
                  { t: "Offline Ready", d: "Syncs data locally when internet is unavailable." }
                ].map((item, i) => (
                  <div key={i} className="flex items-start space-x-4">
                    <div className="w-6 h-6 bg-retro-indigo rounded-full flex-shrink-0 mt-1"></div>
                    <div>
                      <h5 className="font-black uppercase text-xs">{item.t}</h5>
                      <p className="text-[10px] font-bold text-slate-500">{item.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-8">
              <h2 className="text-4xl font-black uppercase tracking-tighter text-retro-rose">Core Benefits</h2>
              <div className="space-y-4">
                {[
                  { t: "Financial Peace", d: "Eliminate the anxiety of 'where did my money go?'." },
                  { t: "Wealth Growth", d: "Identify and plug financial leaks to save more." },
                  { t: "Time Reclaimed", d: "No more spending hours on spreadsheets every weekend." },
                  { t: "Smart Habits", d: "AI coaching helps build sustainable financial discipline." }
                ].map((item, i) => (
                  <div key={i} className="flex items-start space-x-4">
                    <div className="w-6 h-6 bg-retro-rose rounded-full flex-shrink-0 mt-1"></div>
                    <div>
                      <h5 className="font-black uppercase text-xs">{item.t}</h5>
                      <p className="text-[10px] font-bold text-slate-500">{item.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Final Footer */}
          <footer className="text-center pt-24 border-t-8 border-retro-black">
            <div className="flex flex-col items-center space-y-4">
              <div className="w-16 h-16 bg-retro-yellow border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[6px_6px_0px_0px_#000]">
                <i className={`${iconPrefix} fa-brain text-3xl`}></i>
              </div>
              <h3 className="text-2xl font-black uppercase tracking-tighter">DIREKAPIN ECOSYSTEM</h3>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-[8px]">
                PRECISION • INTELLIGENCE • CLARITY
              </p>
              <p className="text-[8px] font-bold text-slate-300 pt-8 uppercase">
                Document Generated on {new Date().toLocaleDateString()} • Version 2.0.4
              </p>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default AppPortfolio;
