import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut as firebaseSignOut, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail, 
  updatePassword as updateFirebasePassword, 
  sendEmailVerification,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  query, 
  collection, 
  where, 
  limit, 
  getDocs,
  getDocFromServer,
  enableIndexedDbPersistence
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId || undefined);

enableIndexedDbPersistence(db).catch((err) => {
  console.warn('Failed to enable offline persistence:', err);
});

export const authService = {
  signInWithGoogle: async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/drive.appdata');
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    
    // Force consent prompt to ensure user has a chance to select all scopes
    provider.setCustomParameters({ prompt: 'consent' });

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      
      const user = result.user;
      const profileRef = doc(db, 'profiles', user.uid);
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) {
        const username = (user.email?.split('@')[0] || `user_${user.uid.slice(0, 5)}`).toLowerCase();
        await setDoc(profileRef, {
          id: user.uid,
          email: user.email || '',
          username,
          subscriptionTier: 'free',
          subscriptionStatus: 'none',
          isAdmin: user.email === 'brem.hidayat@gmail.com',
          referralCode: `${username.replace(/[^a-z0-9]/g, '')}${Math.floor(Math.random() * 1000)}`,
          hasRedeemedTrial: false,
          totalReferrals: 0,
          updatedAt: new Date().toISOString()
        });
        await setDoc(doc(db, 'user_memories', user.uid), {
          userId: user.uid,
          memoryData: { personality: "", habits: [], preferences: {}, last_insights: [] },
          updatedAt: new Date().toISOString()
        });
      }
      return { data: result, token, error: null };
    } catch (error: any) {
      return { data: null, token: null, error };
    }
  },

  signInWithEmail: async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return { data: result, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  signUpWithEmail: async (email: string, password: string, username?: string) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      if (result.user) {
        await sendEmailVerification(result.user);
        
        const user = result.user;
        const profileRef = doc(db, 'profiles', user.uid);
        const resolvedUsername = username ? username.toLowerCase() : (user.email?.split('@')[0] || `user_${user.uid.slice(0, 5)}`).toLowerCase();
        await setDoc(profileRef, {
          id: user.uid,
          email: user.email || '',
          username: resolvedUsername,
          subscriptionTier: 'free',
          subscriptionStatus: 'none',
          referralCode: `${resolvedUsername.replace(/[^a-z0-9]/g, '')}${Math.floor(Math.random() * 1000)}`,
          hasRedeemedTrial: false,
          totalReferrals: 0,
          updatedAt: new Date().toISOString()
        });
        await setDoc(doc(db, 'user_memories', user.uid), {
          userId: user.uid,
          memoryData: { personality: "", habits: [], preferences: {}, last_insights: [] },
          updatedAt: new Date().toISOString()
        });
      }
      return { data: result, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  resetPasswordForEmail: async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  updatePassword: async (password: string) => {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('No user logged in');
      await updateFirebasePassword(user, password);
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  resendVerificationEmail: async () => {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('No user logged in');
      await sendEmailVerification(user);
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  signOut: async () => {
    try {
      await firebaseSignOut(auth);
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  getCurrentUser: async () => {
    return auth.currentUser;
  },

  getProfile: async (userId: string) => {
    try {
      const docRef = doc(db, 'profiles', userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        
        // Backward compatibility: Auto-generate referral code for old users
        if (!data.referralCode) {
          const generatedCode = `${(data.username || 'user').replace(/[^a-z0-9]/g, '')}${Math.floor(Math.random() * 1000)}`;
          await updateDoc(docRef, {
            referralCode: generatedCode,
            hasRedeemedTrial: false,
            totalReferrals: 0
          });
          data.referralCode = generatedCode;
          data.hasRedeemedTrial = false;
          data.totalReferrals = 0;
        }

        return { data, error: null };
      }
      return { data: null, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  updateUsername: async (userId: string, email: string, username: string) => {
    try {
      const docRef = doc(db, 'profiles', userId);
      await setDoc(docRef, {
        id: userId,
        email,
        username: username.toLowerCase(),
        updatedAt: new Date().toISOString()
      }, { merge: true });
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  checkUsernameAvailability: async (username: string) => {
    try {
      const res = await fetch('/api/auth/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      const data = await res.json();
      return { isAvailable: data.isAvailable, error: data.error || null };
    } catch (error: any) {
      return { isAvailable: false, error };
    }
  },

  getEmailByUsername: async (username: string) => {
    try {
      const res = await fetch('/api/auth/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      const data = await res.json();
      return { email: data.email || null, error: data.error || null };
    } catch (error: any) {
      return { email: null, error };
    }
  },

  redeemPromoCode: async (code: string) => {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('No user logged in');
      
      const idToken = await user.getIdToken();
      const res = await fetch('/api/referral/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, code, idToken })
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengklaim kode');
      }
      return { data, error: null };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  testConnection: async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return { success: true, message: 'Connected to Firestore' };
    } catch (error: any) {
      if (error.message && error.message.includes('the client is offline')) {
        return { success: false, message: 'Firebase configuration error: client is offline' };
      }
      // Other errors might be fine (e.g. document doesn't exist)
      return { success: true, message: 'Connected to Firestore (test doc not found)' };
    }
  },

  generateTelegramLink: async (userId: string) => {
    try {
      const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
      
      await setDoc(doc(db, 'telegram_links', token), {
        userId,
        expiresAt,
        createdAt: new Date().toISOString()
      });
      
      const botName = import.meta.env.VITE_TELEGRAM_BOT_NAME || 'DirekapinBot';
      return { 
        url: `https://t.me/${botName}?start=${token}`,
        error: null 
      };
    } catch (error: any) {
      return { url: null, error };
    }
  },
  
  unlinkTelegram: async (userId: string) => {
    try {
      const docRef = doc(db, 'profiles', userId);
      await updateDoc(docRef, {
        telegramChatId: null,
        updatedAt: new Date().toISOString()
      });
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },
  
  linkTelegramManual: async (userId: string, chatId: string) => {
    try {
      const docRef = doc(db, 'profiles', userId);
      await updateDoc(docRef, {
        telegramChatId: chatId,
        updatedAt: new Date().toISOString()
      });
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  }
};

export default app;
