import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  Settings,
  HardDriveDownload,
  ShieldCheck,
  LogOut,
  LogIn,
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
  onOpenBackupSettings?: () => void;
  onOpenAdminControl?: () => void;
  onLockSession?: () => void;
}

export const UserAccountMenu: React.FC<UserAccountMenuProps> = ({
  onNotify,
  onOpenBackupSettings,
  onOpenAdminControl,
  onLockSession,
}) => {
  const { currentUser, userProfile, signInWithGoogleUser, signOutUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName =
    currentUser?.displayName || userProfile?.displayName || 'Workspace Owner';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
        title="Account & Settings"
        aria-label="Account and Settings"
      >
        {currentUser ? (
          <span className="text-[11px] font-bold text-[#1E2929]">
            {displayName.charAt(0).toUpperCase()}
          </span>
        ) : (
          <User className="w-4 h-4" />
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1.5 text-xs text-slate-700">
          <div className="px-3.5 py-2.5 border-b border-slate-100">
            <div className="font-semibold text-slate-900 truncate">
              {currentUser ? displayName : 'Local Workspace'}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {currentUser?.email || 'SQLite + Local Storage'}
            </div>
          </div>

          <div className="py-1">
            {!currentUser ? (
              <button
                type="button"
                onClick={async () => {
                  await signInWithGoogleUser();
                  setIsOpen(false);
                  onNotify?.('Signed in to local workspace profile.');
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-slate-400" />
                <span>Sign in / Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setIsOpen(false);
                  onNotify?.('Signed out.');
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
                <span>Sign out</span>
              </button>
            )}

            {onOpenBackupSettings && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenBackupSettings();
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
              >
                <HardDriveDownload className="w-3.5 h-3.5 text-slate-400" />
                <span>Backup & Restore</span>
              </button>
            )}

            {onOpenAdminControl && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenAdminControl();
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                <span>Settings</span>
              </button>
            )}
          </div>

          {onLockSession && (
            <div className="pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onLockSession();
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>Lock Session</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
