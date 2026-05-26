import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { googleSheetsService } from './googleSheetsService';

export const authService = {
  signInWithGoogle: async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/drive.appdata');

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      
      // Check if profile exists, if not create it
      const profileRef = doc(db, 'profiles', user.uid);
      const profileSnap = await getDoc(profileRef);
      const existingData = profileSnap.exists() ? profileSnap.data() : null;
      
      let settingsToUpdate: any = {};
      if (accessToken) {
        settingsToUpdate.googleAccessToken = accessToken;
        try {
            const existingSpreadsheetId = existingData?.settings?.spreadsheetId;
            const newSpreadsheetId = await googleSheetsService.getOrCreateDatabase(accessToken, existingSpreadsheetId);
            settingsToUpdate.spreadsheetId = newSpreadsheetId;
        } catch (e) {
            console.error("Failed to automatically create spreadsheet during login", e);
        }
      }

      if (!profileSnap.exists()) {
        await setDoc(profileRef, {
          id: user.uid,
          email: user.email || '',
          username: user.email?.split('@')[0] || `user_${user.uid.slice(0, 5)}`,
          subscriptionTier: 'free',
          subscriptionStatus: 'none',
          subscriptionExpiry: null,
          isAdmin: user.email === 'brem.hidayat@gmail.com',
          settings: settingsToUpdate,
          updatedAt: new Date().toISOString()
        });
        
        // Initialize user memory
        await setDoc(doc(db, 'user_memories', user.uid), {
          userId: user.uid,
          memoryData: { personality: "", habits: [], preferences: {}, last_insights: [] },
          updatedAt: new Date().toISOString()
        });
      } else if (accessToken) {
        // Update the access token and spreadsheetId in existing profile settings if it changed
        const updates: any = {};
        if (settingsToUpdate.googleAccessToken && settingsToUpdate.googleAccessToken !== existingData?.settings?.googleAccessToken) {
            updates['settings.googleAccessToken'] = settingsToUpdate.googleAccessToken;
        }
        if (settingsToUpdate.spreadsheetId && settingsToUpdate.spreadsheetId !== existingData?.settings?.spreadsheetId) {
            updates['settings.spreadsheetId'] = settingsToUpdate.spreadsheetId;
        }
        if (Object.keys(updates).length > 0) {
            updates.updatedAt = new Date().toISOString();
            await updateDoc(profileRef, updates);
        }
      }
      
      return { data: { user }, token: accessToken, error: null };
    } catch (error: any) {
      console.error("Google Sign-In Error:", error);
      return { data: null, token: null, error };
    }
  },

  signOut: async () => {
    try {
      localStorage.removeItem('direkapin_local_mode');
      localStorage.removeItem('direkapin_pending_transactions');
      localStorage.removeItem('direkapin_expiry_dismissed');
      sessionStorage.clear();
      await firebaseSignOut(auth);
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  },

  getCurrentUser: (): User | null => {
    return auth.currentUser;
  },

  onAuthStateChange: (callback: (user: User | null) => void) => {
    return onAuthStateChanged(auth, callback);
  },

  getProfile: async (userId: string) => {
    try {
      const docRef = doc(db, 'profiles', userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { data: docSnap.data(), error: null };
      }
      return { data: null, error: new Error("Profile not found") };
    } catch (error: any) {
      return { data: null, error };
    }
  },

  updateUsername: async (userId: string, username: string) => {
    try {
      const profileRef = doc(db, 'profiles', userId);
      await updateDoc(profileRef, {
        username: username.toLowerCase(),
        updatedAt: new Date().toISOString()
      });
      return { error: null };
    } catch (error: any) {
      return { error };
    }
  }
};
