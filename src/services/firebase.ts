import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  writeBatch,
  getDocFromServer,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';
import { Bill, Party, InventoryItem, Expense } from '../types';

export const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId,
};

export const firestoreDatabaseId = firebaseConfigData.firestoreDatabaseId || '(default)';

// Initialize Firebase App singleton
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Initialize Cloud Firestore with custom database ID
export const db = getFirestore(app, firestoreDatabaseId);

// Connection Validation Sentinel
export async function validateFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('[Firebase] Successfully validated Firestore connection.');
    return true;
  } catch (error: any) {
    if (error?.message && error.message.includes('the client is offline')) {
      console.error('[Firebase] Please check your Firebase configuration or internet connection.');
      return false;
    }
    // permission-denied is expected if unauthenticated, but proves server reached
    return true;
  }
}

// User Profile in Firestore
export interface AppUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role: string;
  createdAt?: any;
  lastLoginAt?: any;
}

export async function syncUserProfile(user: FirebaseUser): Promise<AppUserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  const profileData: AppUserProfile = {
    uid: user.uid,
    displayName: user.displayName || 'Jainam ERP User',
    email: user.email,
    photoURL: user.photoURL,
    role: snap.exists() ? snap.data().role || 'admin' : 'admin',
    lastLoginAt: new Date().toISOString(),
  };

  if (!snap.exists()) {
    profileData.createdAt = new Date().toISOString();
  }

  await setDoc(userRef, profileData, { merge: true });
  return profileData;
}

// Google Sign-In Handler with popup and redirect fallback
export async function signInWithGoogle(): Promise<FirebaseUser> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    await syncUserProfile(result.user);
    return result.user;
  } catch (popupError: any) {
    console.warn('[Firebase Auth] Popup blocked or failed, falling back to redirect:', popupError?.message);
    if (popupError?.code === 'auth/popup-blocked' || popupError?.code === 'auth/cancelled-popup-request') {
      await signInWithRedirect(auth, googleProvider);
    }
    throw popupError;
  }
}

export async function checkRedirectAuth(): Promise<FirebaseUser | null> {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      await syncUserProfile(result.user);
      return result.user;
    }
    return null;
  } catch (err) {
    console.warn('[Firebase Auth] Check redirect error:', err);
    return null;
  }
}

export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, (user) => {
    callback(user);
    if (user) {
      syncUserProfile(user).catch((e) => console.warn('[Firebase] sync profile note:', e));
    }
  });
}

// -------------------------------------------------------------
// FIRESTORE DATA PERSISTENCE SERVICES (USER-SCOPED)
// -------------------------------------------------------------

// 1. Bills Persistence
export async function saveBillsToFirestore(userId: string, bills: Bill[]): Promise<void> {
  if (!userId || !Array.isArray(bills)) return;
  const batch = writeBatch(db);
  const billsCol = collection(db, 'users', userId, 'bills');

  // Firestore batch limit is 500 operations
  const slice = bills.slice(0, 450);
  for (const bill of slice) {
    const billRef = doc(billsCol, bill.id);
    batch.set(billRef, { ...bill, updatedAt: new Date().toISOString() }, { merge: true });
  }

  await batch.commit();
}

export async function loadBillsFromFirestore(userId: string): Promise<Bill[]> {
  if (!userId) return [];
  const billsCol = collection(db, 'users', userId, 'bills');
  const snap = await getDocs(billsCol);
  const bills: Bill[] = [];
  snap.forEach((docSnap) => {
    bills.push(docSnap.data() as Bill);
  });
  return bills;
}

// 2. Parties Persistence
export async function savePartiesToFirestore(userId: string, parties: Party[]): Promise<void> {
  if (!userId || !Array.isArray(parties)) return;
  const batch = writeBatch(db);
  const partiesCol = collection(db, 'users', userId, 'parties');

  const slice = parties.slice(0, 450);
  for (const party of slice) {
    const partyRef = doc(partiesCol, party.id);
    batch.set(partyRef, { ...party, updatedAt: new Date().toISOString() }, { merge: true });
  }

  await batch.commit();
}

export async function loadPartiesFromFirestore(userId: string): Promise<Party[]> {
  if (!userId) return [];
  const partiesCol = collection(db, 'users', userId, 'parties');
  const snap = await getDocs(partiesCol);
  const parties: Party[] = [];
  snap.forEach((docSnap) => {
    parties.push(docSnap.data() as Party);
  });
  return parties;
}

// 3. Inventory Persistence
export async function saveInventoryToFirestore(userId: string, inventory: InventoryItem[]): Promise<void> {
  if (!userId || !Array.isArray(inventory)) return;
  const batch = writeBatch(db);
  const invCol = collection(db, 'users', userId, 'inventory');

  const slice = inventory.slice(0, 450);
  for (const item of slice) {
    const itemRef = doc(invCol, item.id);
    batch.set(itemRef, { ...item, updatedAt: new Date().toISOString() }, { merge: true });
  }

  await batch.commit();
}

export async function loadInventoryFromFirestore(userId: string): Promise<InventoryItem[]> {
  if (!userId) return [];
  const invCol = collection(db, 'users', userId, 'inventory');
  const snap = await getDocs(invCol);
  const items: InventoryItem[] = [];
  snap.forEach((docSnap) => {
    items.push(docSnap.data() as InventoryItem);
  });
  return items;
}

// 4. Expenses Persistence
export async function saveExpensesToFirestore(userId: string, expenses: Expense[]): Promise<void> {
  if (!userId || !Array.isArray(expenses)) return;
  const batch = writeBatch(db);
  const expCol = collection(db, 'users', userId, 'expenses');

  const slice = expenses.slice(0, 450);
  for (const exp of slice) {
    const expRef = doc(expCol, exp.id);
    batch.set(expRef, { ...exp, updatedAt: new Date().toISOString() }, { merge: true });
  }

  await batch.commit();
}

export async function loadExpensesFromFirestore(userId: string): Promise<Expense[]> {
  if (!userId) return [];
  const expCol = collection(db, 'users', userId, 'expenses');
  const snap = await getDocs(expCol);
  const list: Expense[] = [];
  snap.forEach((docSnap) => {
    list.push(docSnap.data() as Expense);
  });
  return list;
}

// 5. Complete Cloud Backup & Restore
export async function syncCompleteStateToFirestore(
  userId: string,
  payload: {
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  }
): Promise<{ success: boolean; timestamp: string }> {
  await Promise.all([
    saveBillsToFirestore(userId, payload.bills),
    savePartiesToFirestore(userId, payload.parties),
    saveInventoryToFirestore(userId, payload.inventory),
    saveExpensesToFirestore(userId, payload.expenses),
  ]);

  const timestamp = new Date().toISOString();
  await setDoc(
    doc(db, 'users', userId),
    { lastSyncTimestamp: timestamp },
    { merge: true }
  );

  return { success: true, timestamp };
}
