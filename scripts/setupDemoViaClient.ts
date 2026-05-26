import "dotenv/config";
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

// Read firebase-applet-config
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function setup() {
  const defaultEmail = 'demo1@direkapin.com';
  const password = 'demo123';
  const username = 'demo1';

  let uid;
  try {
    const uc = await createUserWithEmailAndPassword(auth, defaultEmail, password);
    uid = uc.user.uid;
    console.log("Created user", uid);
  } catch (e: any) {
    if (e.code === 'auth/email-already-in-use') {
      const uc = await signInWithEmailAndPassword(auth, defaultEmail, password);
      uid = uc.user.uid;
      console.log("Logged in existing user", uid);
    } else {
      console.error(e);
      process.exit(1);
    }
  }

  const profileRef = doc(db, 'profiles', uid);
  await setDoc(profileRef, {
    username: username,
    email: defaultEmail,
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    subscriptionExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    aiUsageCount: 0,
    settings: {
        themeMode: 'dark',
        language: 'id',
        subscriptionTier: 'pro',
        ocrUsageCount: 0,
        liveUsageCount: 0
    }
  }, { merge: true });

  const usernameRef = doc(db, 'usernames', username);
  await setDoc(usernameRef, {
    email: defaultEmail,
    uid: uid,
    createdAt: new Date().toISOString()
  });

  console.log("Profile & username reserved.");

  // We have no way to easily run generateDemoData because it relies on the frontend `financeService`.
  // BUT we can just do it in the browser!
  console.log("Next, login with 'demo1' and 'demo123' in the browser, and I will add an auto-demo builder.");
  process.exit(0);
}

setup();
