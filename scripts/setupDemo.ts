import dotenv from 'dotenv';
import * as admin from 'firebase-admin';

dotenv.config();

const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: privateKey,
    }),
  });
}

const db = admin.firestore();
const auth = admin.auth();

async function setupDemo() {
  try {
    const defaultEmail = 'demo1@direkapin.com';
    const password = 'demo123';
    let userRecord;
    
    try {
      userRecord = await auth.getUserByEmail(defaultEmail);
      console.log('User already exists, updating password...');
      await auth.updateUser(userRecord.uid, { password });
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        userRecord = await auth.createUser({
          email: defaultEmail,
          password: password,
          displayName: 'Demo User 1',
        });
        console.log('Successfully created new user:', userRecord.uid);
      } else {
        throw error;
      }
    }

    const userId = userRecord.uid;
    
    // Create or update profile
    const profileRef = db.collection('profiles').doc(userId);
    await profileRef.set({
      username: 'demo1',
      subscriptionTier: 'pro',
      subscriptionStatus: 'active',
      subscriptionExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
      email: defaultEmail,
      aiUsageCount: 0,
      settings: {
        themeMode: 'dark',
        language: 'id',
        subscriptionTier: 'pro',
        ocrUsageCount: 0,
        liveUsageCount: 0
      }
    }, { merge: true });

    console.log('Profile created/updated with pro subscription');
    
    console.log('Done!');
  } catch (error) {
    console.error('Error setting up demo:', error);
  }
}

setupDemo();
