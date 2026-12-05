import React, { createContext, useContext, useState, useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  signInWithGoogle,
  checkRedirectAuth,
  signOutFromFirebase,
  subscribeToAuth,
  validateFirestoreConnection,
  AppUserProfile,
  syncUserProfile,
  syncCompleteStateToFirestore,
  loadBillsFromFirestore,
  loadPartiesFromFirestore,
  loadInventoryFromFirestore,
  loadExpensesFromFirestore,
} from '../services/firebase';
import { Bill, Party, InventoryItem, Expense } from '../types';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userProfile: AppUserProfile | null;
  isLoadingAuth: boolean;
  isCloudSyncing: boolean;
  lastCloudSync: string | null;
  signInWithGoogleUser: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncDataToCloud: (data: {
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  }) => Promise<boolean>;
  pullDataFromCloud: () => Promise<{
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  } | null>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userProfile: null,
  isLoadingAuth: true,
  isCloudSyncing: false,
  lastCloudSync: null,
  signInWithGoogleUser: async () => {},
  signOutUser: async () => {},
  syncDataToCloud: async () => false,
  pullDataFromCloud: async () => null,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<AppUserProfile | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [lastCloudSync, setLastCloudSync] = useState<string | null>(() => {
    return localStorage.getItem('jainam_last_cloud_sync') || null;
  });

  // Startup Connection Validation & Redirect Result Check
  useEffect(() => {
    validateFirestoreConnection().catch((err) => {
      console.warn('[Firebase] Initial connection check notice:', err);
    });

    checkRedirectAuth()
      .then((user) => {
        if (user) {
          setCurrentUser(user);
        }
      })
      .catch((err) => {
        console.warn('[Firebase Auth] Redirect result check note:', err);
      });

    const unsubscribe = subscribeToAuth((user) => {
      setCurrentUser(user);
      if (user) {
        syncUserProfile(user)
          .then((profile) => setUserProfile(profile))
          .catch((err) => console.warn('[Firebase] sync profile failed:', err));
      } else {
        setUserProfile(null);
      }
      setIsLoadingAuth(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogleUser = async () => {
    setIsLoadingAuth(true);
    try {
      const user = await signInWithGoogle();
      setCurrentUser(user);
      const profile = await syncUserProfile(user);
      setUserProfile(profile);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const signOutUser = async () => {
    await signOutFromFirebase();
    setCurrentUser(null);
    setUserProfile(null);
  };

  const syncDataToCloud = async (data: {
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  }): Promise<boolean> => {
    if (!currentUser) return false;
    setIsCloudSyncing(true);
    try {
      const res = await syncCompleteStateToFirestore(currentUser.uid, data);
      setLastCloudSync(res.timestamp);
      localStorage.setItem('jainam_last_cloud_sync', res.timestamp);
      return true;
    } catch (err) {
      console.error('[Firebase Firestore] Cloud sync failed:', err);
      return false;
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const pullDataFromCloud = async () => {
    if (!currentUser) return null;
    setIsCloudSyncing(true);
    try {
      const [bills, parties, inventory, expenses] = await Promise.all([
        loadBillsFromFirestore(currentUser.uid),
        loadPartiesFromFirestore(currentUser.uid),
        loadInventoryFromFirestore(currentUser.uid),
        loadExpensesFromFirestore(currentUser.uid),
      ]);
      const timestamp = new Date().toISOString();
      setLastCloudSync(timestamp);
      localStorage.setItem('jainam_last_cloud_sync', timestamp);
      return { bills, parties, inventory, expenses };
    } catch (err) {
      console.error('[Firebase Firestore] Pull from cloud failed:', err);
      return null;
    } finally {
      setIsCloudSyncing(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        isLoadingAuth,
        isCloudSyncing,
        lastCloudSync,
        signInWithGoogleUser,
        signOutUser,
        syncDataToCloud,
        pullDataFromCloud,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
