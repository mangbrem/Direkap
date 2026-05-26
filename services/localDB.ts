import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Transaction, Account, Category, RecurringTransaction, AppSettings, UserMemory } from '../types';

export interface DirekapinDB extends DBSchema {
  transactions: {
    key: string;
    value: Transaction;
    indexes: { 'userId': string, 'date': string, 'accountId': string };
  };
  accounts: {
    key: string;
    value: Account;
    indexes: { 'userId': string };
  };
  profiles: {
    key: string;
    value: any; // Contains settings, subscriptionStatus, etc.
  };
  recurring_transactions: {
    key: string;
    value: RecurringTransaction;
    indexes: { 'userId': string };
  };
  user_memories: {
    key: string;
    value: UserMemory;
  };
  audit_logs: {
    key: string;
    value: any;
    indexes: { 'userId': string, 'timestamp': string };
  };
}

let dbPromise: Promise<IDBPDatabase<DirekapinDB>> | null = null;

export const localDB = {
  async init() {
    if (!dbPromise) {
      dbPromise = openDB<DirekapinDB>('direkapin-local-db', 1, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('transactions')) {
            const store = db.createObjectStore('transactions', { keyPath: 'id' });
            store.createIndex('userId', 'userId');
            store.createIndex('date', 'date');
            store.createIndex('accountId', 'accountId');
          }
          if (!db.objectStoreNames.contains('accounts')) {
            const store = db.createObjectStore('accounts', { keyPath: 'id' });
            store.createIndex('userId', 'userId');
          }
          if (!db.objectStoreNames.contains('profiles')) {
            db.createObjectStore('profiles', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('recurring_transactions')) {
            const store = db.createObjectStore('recurring_transactions', { keyPath: 'id' });
            store.createIndex('userId', 'userId');
          }
          if (!db.objectStoreNames.contains('user_memories')) {
            db.createObjectStore('user_memories', { keyPath: 'userId' });
          }
          if (!db.objectStoreNames.contains('audit_logs')) {
            const store = db.createObjectStore('audit_logs', { keyPath: 'id' });
            store.createIndex('userId', 'userId');
            store.createIndex('timestamp', 'timestamp');
          }
        },
      });
    }
    return dbPromise;
  },

  async clearAllData() {
    const db = await this.init();
    await Promise.all([
      db.clear('transactions'),
      db.clear('accounts'),
      db.clear('profiles'),
      db.clear('recurring_transactions'),
      db.clear('user_memories'),
      db.clear('audit_logs')
    ]);
  },

  async exportData() {
    const db = await this.init();
    return {
      transactions: await db.getAll('transactions'),
      accounts: await db.getAll('accounts'),
      profiles: await db.getAll('profiles'),
      recurring_transactions: await db.getAll('recurring_transactions'),
      user_memories: await db.getAll('user_memories'),
      audit_logs: await db.getAll('audit_logs'),
      exportedAt: new Date().toISOString()
    };
  },

  // CRUD Helpers
  async getTransactions(userId: string): Promise<Transaction[]> {
    const db = await this.init();
    const txs = await db.getAllFromIndex('transactions', 'userId', userId);
    return txs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },
  async saveTransaction(t: Transaction) {
    const db = await this.init();
    await db.put('transactions', t);
  },
  async deleteTransaction(id: string) {
    const db = await this.init();
    await db.delete('transactions', id);
  },
  async getAccounts(userId: string): Promise<Account[]> {
    const db = await this.init();
    return await db.getAllFromIndex('accounts', 'userId', userId);
  },
  async saveAccount(a: Account) {
    const db = await this.init();
    await db.put('accounts', a);
  },
  async deleteAccount(id: string) {
    const db = await this.init();
    await db.delete('accounts', id);
  },
  async getProfile(userId: string) {
    const db = await this.init();
    return await db.get('profiles', userId);
  },
  async saveProfile(p: any) {
    const db = await this.init();
    await db.put('profiles', p);
  },
  async getRecurringTransactions(userId: string): Promise<RecurringTransaction[]> {
    const db = await this.init();
    return await db.getAllFromIndex('recurring_transactions', 'userId', userId);
  },
  async saveRecurringTransaction(r: RecurringTransaction) {
    const db = await this.init();
    await db.put('recurring_transactions', r);
  },
  async deleteRecurringTransaction(id: string) {
    const db = await this.init();
    await db.delete('recurring_transactions', id);
  },
  async getUserMemory(userId: string): Promise<UserMemory | undefined> {
    const db = await this.init();
    return await db.get('user_memories', userId);
  },
  async saveUserMemory(m: UserMemory) {
    const db = await this.init();
    await db.put('user_memories', m);
  },

  async importData(data: any) {
    const db = await this.init();
    const tx = db.transaction(
      ['transactions', 'accounts', 'profiles', 'recurring_transactions', 'user_memories', 'audit_logs'],
      'readwrite'
    );
    
    // Clear existing data first
    await Promise.all([
      tx.objectStore('transactions').clear(),
      tx.objectStore('accounts').clear(),
      tx.objectStore('profiles').clear(),
      tx.objectStore('recurring_transactions').clear(),
      tx.objectStore('user_memories').clear(),
      tx.objectStore('audit_logs').clear()
    ]);

    // Insert new data
    for (const t of data.transactions || []) tx.objectStore('transactions').put(t);
    for (const a of data.accounts || []) tx.objectStore('accounts').put(a);
    for (const p of data.profiles || []) tx.objectStore('profiles').put(p);
    for (const r of data.recurring_transactions || []) tx.objectStore('recurring_transactions').put(r);
    for (const m of data.user_memories || []) tx.objectStore('user_memories').put(m);
    for (const l of data.audit_logs || []) tx.objectStore('audit_logs').put(l);

    await tx.done;
  }
};
