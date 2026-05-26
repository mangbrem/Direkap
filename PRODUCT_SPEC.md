# Product Specification: Direkapin

## 1. Executive Summary
Direkapin is a next-generation personal financial management application that leverages Artificial Intelligence to simplify the tedious task of expense tracking. With a bold Neo-Brutalism design, it offers a refreshing and highly functional user interface that prioritizes clarity and ease of use.

## 2. Problem Statement
Traditional finance apps often fail because:
- **High Friction:** Manual data entry is time-consuming and easily forgotten.
- **Complexity:** Overwhelming charts and menus confuse non-expert users.
- **Lack of Insight:** They record data but don't provide actionable advice.

## 3. Solutions & Core Features

### 3.1. AI-First Interaction (Omni-Voice & Chat)
- **Natural Language Processing:** Users can record transactions by simply typing or speaking (e.g., "Spent 50k on lunch using BCA").
- **Voice-Driven Mutation:** Users can edit or delete existing transactions entirely through voice commands via Omni-Voice. The AI is sandboxed to verify transaction IDs explicitly before modifying.
- **Smart OCR:** Receipt scanning extracts items, amounts, and dates automatically.
- **AI Financial Advisor:** Gemini-powered insights analyze spending habits and suggest optimizations.

### 3.2. Dynamic Dashboard
- **Modular Widgets:** Users can customize their dashboard with widgets like Net Worth, Savings Rate, and Asset Allocation.
- **Real-time Synchronization:** Instant updates across devices using Firebase Firestore real-time capabilities.
- **Data Freshness:** Clear "Last Updated" indicators ensure users are always looking at current data.

### 3.3. Comprehensive Financial Management
- **Multi-Account Tracking:** Manage Cash, Bank, E-Wallets, Investments, and Liabilities in one place.
- **Budgeting:** Set monthly limits per category with proactive AI alerts.
- **Recurring Transactions:** Automate fixed expenses like Netflix, Spotify, or rent.
- **Professional Accounting:** Generate Balance Sheets and Cash Flow statements for a deeper financial view.

### 3.4. Security & Privacy
- **Audit Logs:** Every change is recorded for transparency.
- **Data Ownership:** Users can export their entire history to JSON or Google Sheets.
- **Secure Auth:** Industry-standard authentication via Firebase Auth (Google OAuth & Email).

## 4. Technical Architecture
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, Framer Motion.
- **Backend:** Firebase (Firestore, Auth, Storage).
- **AI Engine:** Google Gemini 2.5 Flash (for speed) and Pro (for deep analysis).
- **Payment Gateway:** Firebase / Google Play Billing for mobile capabilities.

## 5. Roadmap
- **Q2 2026:** Bank statement auto-import (via OCR/PDF).
- **Q3 2026:** Collaborative family accounts.
- **Q4 2026:** AI-driven investment recommendations.

---
*Document Version: 1.2.0*
*Last Updated: April 29, 2026*
