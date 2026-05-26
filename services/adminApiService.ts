/**
 * adminApiService.ts — Manages admin-set API keys for Free/Paid tiers.
 * 
 * Keys are stored encrypted in Firestore at `app_config/api_keys`.
 * Any authenticated user can READ (to use the keys).
 * Only admin users can WRITE (to configure keys).
 */

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { encryptApiKey, decryptApiKey } from './cryptoUtils';
import { AdminApiConfig, TierApiKeys } from '../types';

const CONFIG_DOC_PATH = 'app_config';
const CONFIG_DOC_ID = 'api_keys';

// In-memory cache with TTL
let _cache: { free: TierApiKeys | null; paid: TierApiKeys | null; lastFetch: number } = {
  free: null,
  paid: null,
  lastFetch: 0,
};
const CACHE_TTL = 60_000; // 60 seconds

const EMPTY_TIER: TierApiKeys = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  groqApiKey: '',
  groqModel: '',
  openRouterApiKey: '',
  openRouterModel: '',
  cohereApiKey: '',
  cohereModel: '',
};

/**
 * Encrypt all API key fields in a TierApiKeys object.
 */
async function encryptTier(tier: TierApiKeys): Promise<Record<string, string>> {
  return {
    geminiApiKey: await encryptApiKey(tier.geminiApiKey || ''),
    geminiModel: tier.geminiModel || '',
    groqApiKey: await encryptApiKey(tier.groqApiKey || ''),
    groqModel: tier.groqModel || '',
    openRouterApiKey: await encryptApiKey(tier.openRouterApiKey || ''),
    openRouterModel: tier.openRouterModel || '',
    cohereApiKey: await encryptApiKey(tier.cohereApiKey || ''),
    cohereModel: tier.cohereModel || '',
  };
}

/**
 * Decrypt all API key fields from a stored tier object.
 */
async function decryptTier(stored: Record<string, string>): Promise<TierApiKeys> {
  return {
    geminiApiKey: await decryptApiKey(stored.geminiApiKey || ''),
    geminiModel: stored.geminiModel || 'gemini-2.5-flash',
    groqApiKey: await decryptApiKey(stored.groqApiKey || ''),
    groqModel: stored.groqModel || '',
    openRouterApiKey: await decryptApiKey(stored.openRouterApiKey || ''),
    openRouterModel: stored.openRouterModel || '',
    cohereApiKey: await decryptApiKey(stored.cohereApiKey || ''),
    cohereModel: stored.cohereModel || '',
  };
}

export const adminApiService = {
  /**
   * Save API keys for both tiers. Admin-only operation.
   */
  async saveApiKeys(config: { free: TierApiKeys; paid: TierApiKeys }): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const docRef = doc(db, CONFIG_DOC_PATH, CONFIG_DOC_ID);
    const encryptedFree = await encryptTier(config.free);
    const encryptedPaid = await encryptTier(config.paid);

    await setDoc(docRef, {
      free: encryptedFree,
      paid: encryptedPaid,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    });

    // Invalidate cache
    _cache = { free: config.free, paid: config.paid, lastFetch: Date.now() };
  },

  /**
   * Get decrypted API keys for a specific tier.
   * Uses in-memory cache with 60s TTL.
   */
  async getApiKeysForTier(tier: 'free' | 'paid'): Promise<TierApiKeys> {
    const now = Date.now();

    // Return from cache if fresh
    if (_cache[tier] && (now - _cache.lastFetch < CACHE_TTL)) {
      return _cache[tier]!;
    }

    try {
      const docRef = doc(db, CONFIG_DOC_PATH, CONFIG_DOC_ID);
      const snap = await getDoc(docRef);

      if (!snap.exists()) {
        return { ...EMPTY_TIER };
      }

      const data = snap.data();
      const freeTier = data.free ? await decryptTier(data.free) : { ...EMPTY_TIER };
      const paidTier = data.paid ? await decryptTier(data.paid) : { ...EMPTY_TIER };

      _cache = { free: freeTier, paid: paidTier, lastFetch: Date.now() };
      return _cache[tier]!;
    } catch (err) {
      console.error('Failed to fetch admin API keys:', err);
      // Return cached if available, else empty
      return _cache[tier] || { ...EMPTY_TIER };
    }
  },

  /**
   * Get raw (encrypted) config for admin display.
   * Returns the full AdminApiConfig with decrypted values.
   */
  async getFullConfig(): Promise<AdminApiConfig | null> {
    try {
      const docRef = doc(db, CONFIG_DOC_PATH, CONFIG_DOC_ID);
      const snap = await getDoc(docRef);

      if (!snap.exists()) return null;

      const data = snap.data();
      const freeTier = data.free ? await decryptTier(data.free) : { ...EMPTY_TIER };
      const paidTier = data.paid ? await decryptTier(data.paid) : { ...EMPTY_TIER };

      return {
        free: freeTier,
        paid: paidTier,
        updatedAt: data.updatedAt || '',
        updatedBy: data.updatedBy || '',
      };
    } catch (err) {
      console.error('Failed to fetch full admin API config:', err);
      return null;
    }
  },

  /**
   * Invalidate the in-memory cache (useful after admin saves new keys).
   */
  invalidateCache() {
    _cache = { free: null, paid: null, lastFetch: 0 };
  },
};
