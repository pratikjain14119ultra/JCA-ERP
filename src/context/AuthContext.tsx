import React, { createContext, useContext, useState } from 'react';
import { Bill, Party, InventoryItem, Expense } from '../types';

export interface LocalAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface AppUserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  photoURL?: string;
}

interface AuthContextType {
  currentUser: LocalAuthUser | null;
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
  isLoadingAuth: false,
  isCloudSyncing: false,
  lastCloudSync: null,
  signInWithGoogleUser: async () => {},
  signOutUser: async () => {},
  syncDataToCloud: async () => false,
  pullDataFromCloud: async () => null,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<LocalAuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<AppUserProfile | null>(null);
  const [isLoadingAuth] = useState<boolean>(false);
  const [isCloudSyncing] = useState<boolean>(false);
  const [lastCloudSync, setLastCloudSync] = useState<string | null>(() => {
    try {
      return localStorage.getItem('jainam_last_storage_save_time') || null;
    } catch {
      return null;
    }
  });

  const signInWithGoogleUser = async () => {
    // Local desktop mode: cloud auth is optional and disabled by default
    const localProfile: AppUserProfile = {
      uid: 'local-owner',
      email: 'owner@jainamerp.local',
      displayName: 'Workspace Owner',
      role: 'Admin',
    };
    setCurrentUser({
      uid: localProfile.uid,
      email: localProfile.email,
      displayName: localProfile.displayName,
      photoURL: null,
    });
    setUserProfile(localProfile);
  };

  const signOutUser = async () => {
    setCurrentUser(null);
    setUserProfile(null);
  };

  const syncDataToCloud = async (): Promise<boolean> => {
    const timestamp = new Date().toISOString();
    setLastCloudSync(timestamp);
    try {
      localStorage.setItem('jainam_last_storage_save_time', timestamp);
    } catch {
      // ignore storage errors
    }
    return true;
  };

  const pullDataFromCloud = async () => {
    return null;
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
