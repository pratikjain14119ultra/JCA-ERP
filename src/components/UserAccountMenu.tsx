import React, { useState, useRef, useEffect } from 'react';
import {
  LogIn,
  LogOut,
  Cloud,
  CloudUpload,
  CloudDownload,
  ShieldCheck,
  User,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Bill, Party, InventoryItem, Expense } from '../types';

interface UserAccountMenuProps {
  bills: Bill[];
  parties: Party[];
  inventory: InventoryItem[];
  expenses: Expense[];
  onApplyCloudData?: (data: {
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  }) => void;
  onNotify?: (msg: string) => void;
}

export const UserAccountMenu: React.FC<UserAccountMenuProps> = ({
  bills,
  parties,
  inventory,
  expenses,
  onApplyCloudData,
  onNotify,
}) => {
  const {
    currentUser,
    userProfile,
    isLoadingAuth,
    isCloudSyncing,
    lastCloudSync,
    signInWithGoogleUser,
    signOutUser,
    syncDataToCloud,
    pullDataFromCloud,
  } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogleUser();
      onNotify?.('Successfully authenticated with Google!');
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        alert('Google Sign-In notice: ' + (err?.message || 'Authentication could not complete.'));
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setIsOpen(false);
    onNotify?.('Signed out of Google account.');
  };

  const handleManualSyncToCloud = async () => {
    if (!currentUser) return;
    const ok = await syncDataToCloud({ bills, parties, inventory, expenses });
    if (ok) {
      setSyncStatusMsg('✓ Successfully synced all ERP data to Cloud Firestore!');
      onNotify?.('Cloud sync complete: Bills, parties, inventory and expenses backed up to Firestore.');
      setTimeout(() => setSyncStatusMsg(null), 4000);
    } else {
      setSyncStatusMsg('Cloud sync encountered an issue. Check console.');
    }
  };

  const handlePullFromCloud = async () => {
    if (!currentUser) return;
    if (
      window.confirm(
        'Pull latest data from Cloud Firestore? This will merge and restore records from your cloud database.'
      )
    ) {
      const data = await pullDataFromCloud();
      if (data && onApplyCloudData) {
        onApplyCloudData(data);
        setSyncStatusMsg(`✓ Restored ${data.bills.length} bills from Firestore!`);
        onNotify?.(`Pulled ${data.bills.length} bills and ${data.parties.length} parties from Cloud Firestore.`);
        setTimeout(() => setSyncStatusMsg(null), 4000);
      }
    }
  };

  if (isLoadingAuth) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F3EFE8] border border-[#DDD6C9] rounded-lg text-xs font-semibold text-slate-600">
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
        <span className="hidden sm:inline">Connecting Auth...</span>
      </div>
    );
  }

  // Not signed in: show Google Sign-In button
  if (!currentUser) {
    return (
      <button
        type="button"
        onClick={handleSignIn}
        className="inline-flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-lg border border-slate-300 shadow-2xs transition-all cursor-pointer hover:shadow-sm"
        title="Sign in with Google to enable secure Firestore cloud persistence"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span className="hidden sm:inline">Sign in with Google</span>
        <span className="sm:hidden">Sign in</span>
      </button>
    );
  }

  // Signed in user menu button & popup
  const userPhoto = currentUser.photoURL;
  const userDisplayName = currentUser.displayName || currentUser.email?.split('@')[0] || 'User';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 p-1 pl-2 pr-2.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-lg border border-slate-300 shadow-2xs transition-all cursor-pointer"
        title={`Signed in as ${currentUser.email} (Firestore Connected)`}
      >
        {userPhoto ? (
          <img
            src={userPhoto}
            alt={userDisplayName}
            className="w-5 h-5 rounded-full ring-1 ring-slate-300 object-cover"
          />
        ) : (
          <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-black">
            {userDisplayName.charAt(0).toUpperCase()}
          </div>
        )}

        <div className="text-left hidden md:block">
          <div className="text-[11px] font-bold text-slate-900 leading-tight truncate max-w-[120px]">
            {userDisplayName}
          </div>
          <div className="text-[9px] text-emerald-600 font-semibold flex items-center gap-1 leading-tight">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Firestore Synced</span>
          </div>
        </div>

        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {/* Account & Firestore Sync Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-4 text-xs text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* User Profile Card */}
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            {userPhoto ? (
              <img
                src={userPhoto}
                alt={userDisplayName}
                className="w-10 h-10 rounded-full ring-2 ring-indigo-500/30 object-cover shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-black shrink-0">
                {userDisplayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-bold text-slate-900 text-sm truncate">{userDisplayName}</div>
              <div className="text-slate-500 text-[11px] truncate">{currentUser.email}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                  {userProfile?.role || 'Admin'}
                </span>
                <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Verified Google ID</span>
                </span>
              </div>
            </div>
          </div>

          {/* Firestore Database Status */}
          <div className="py-3 border-b border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-indigo-600" />
                <span>Cloud Firestore:</span>
              </span>
              <span className="font-mono font-bold text-emerald-600 text-[10px] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Connected
              </span>
            </div>

            {lastCloudSync && (
              <div className="text-[10px] text-slate-400">
                Last Cloud Sync: {new Date(lastCloudSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })},{' '}
                {new Date(lastCloudSync).toLocaleDateString()}
              </div>
            )}

            {syncStatusMsg && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-[11px] font-medium animate-fade-in">
                {syncStatusMsg}
              </div>
            )}
          </div>

          {/* Cloud Actions */}
          <div className="py-2.5 border-b border-slate-100 space-y-1.5">
            <button
              type="button"
              onClick={handleManualSyncToCloud}
              disabled={isCloudSyncing}
              className="w-full px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 rounded-xl font-bold text-xs flex items-center justify-between transition-colors cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-2">
                {isCloudSyncing ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                ) : (
                  <CloudUpload className="w-4 h-4 text-indigo-600" />
                )}
                <span>Sync All to Firestore Cloud</span>
              </div>
              <span className="text-[10px] text-indigo-600 font-mono">
                {bills.length} Bills
              </span>
            </button>

            <button
              type="button"
              onClick={handlePullFromCloud}
              disabled={isCloudSyncing}
              className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs flex items-center justify-between transition-colors cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-2">
                <CloudDownload className="w-4 h-4 text-slate-600" />
                <span>Pull & Restore from Cloud</span>
              </div>
            </button>
          </div>

          {/* Sign Out */}
          <div className="pt-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full px-3 py-2 hover:bg-rose-50 text-rose-600 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out of Google Account</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
