import { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../config/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  deleteUser
} from 'firebase/auth';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';

const AuthContext = createContext({
  currentUser: null,
  signup: async () => { },
  login: async () => { },
  loginWithGoogle: async () => { },
  logout: async () => { },
  resetPassword: async () => { },
  deleteUserAccount: async () => { },
  loading: false
});

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    console.error("useAuth returned undefined! This means AuthProvider is missing.");
  }
  return context;
}

export function AuthProvider({ children }) {
  console.log("AuthProvider mounted");
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function signup(email, password, displayName) {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(userCredential.user, { displayName });
    setCurrentUser({ ...userCredential.user, displayName });
    return userCredential;
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function logout() {
    return signOut(auth);
  }

  function resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  }

  function deleteUserAccount() {
    if (auth.currentUser) {
      return deleteUser(auth.currentUser);
    }
    return Promise.resolve();
  }

  async function loginWithGoogle() {
    try {
      if (Capacitor.isNativePlatform()) {
        // iOS / Android NATIVE Flow
        const googleUser = await GoogleAuth.signIn();
        const idToken = googleUser?.authentication?.idToken;
        if (!idToken) {
          throw new Error('Missing Google authentication token.');
        }
        const credential = GoogleAuthProvider.credential(idToken);
        return await signInWithCredential(auth, credential);
      } else {
        // WEB / Browser Flow
        const provider = new GoogleAuthProvider();
        return await signInWithPopup(auth, provider);
      }
    } catch (error) {
      console.error("Google Sign-In Error:", error);
      throw error;
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, user => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    signup,
    login,
    loginWithGoogle,
    logout,
    resetPassword,
    deleteUserAccount,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}>
          <div className="spinner" style={{ width: 38, height: 38, borderWidth: 3 }} />
        </div>
      ) : children}
    </AuthContext.Provider>
  );
}
