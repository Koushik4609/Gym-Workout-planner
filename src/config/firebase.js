import { initializeApp } from "firebase/app";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBu0lm0APW9jKa75PG3i7kChr3o9ADyrIE",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "gym-planner-71449.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "gym-planner-71449",
  storageBucket: "gym-planner-71449.firebasestorage.app",
  messagingSenderId: "1032778462091",
  appId: "1:1032778462091:web:b1d7d2a5789f21d3e8e7a0" 
};

export const app = initializeApp(firebaseConfig);

// On native iOS/Android use indexedDB (no popup needed).
// On web, use browserLocalPersistence + browserPopupRedirectResolver so signInWithPopup works.
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : initializeAuth(app, {
      persistence: browserLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver
    });

export const db = getFirestore(app);
