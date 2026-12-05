import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Lock, Unlock, KeyRound, ShieldAlert, Check, X, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { verifyPin, hashPin } from '../utils/vaultCrypto';
import { recordAuditLog } from '../utils/auditLogger';

interface NonGstVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  currentPin: string;
  onUpdatePin: (newPinHash: string) => void;
}

export const NonGstVaultModal: React.FC<NonGstVaultModalProps> = ({
  isOpen,
  onClose,
  isUnlocked,
  onUnlock,
  onLock,
  currentPin,
  onUpdatePin,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutTimer, setLockoutTimer] = useState(0);

  // Change PIN mode
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [changePinSuccess, setChangePinSuccess] = useState(false);

  // Handle Lockout Timer Countdown
  useEffect(() => {
    let interval: NodeJS.Timeout | undefined;
    if (lockoutTimer > 0) {
      interval = setInterval(() => {
        setLockoutTimer((prev) => {
          if (prev <= 1) {
            setFailedAttempts(0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [lockoutTimer]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutTimer > 0) return;

    setIsVerifying(true);
    setErrorMsg('');

    try {
      const isValid = await verifyPin(pinInput, currentPin);
      if (isValid) {
        setErrorMsg('');
        setPinInput('');
        setFailedAttempts(0);
        recordAuditLog('VAULT_ACCESS', 'Vault', 'Non-GST Vault unlocked successfully');
        onUnlock();
        onClose();
      } else {
        const newAttempts = failedAttempts + 1;
        setFailedAttempts(newAttempts);
        recordAuditLog('VAULT_ACCESS', 'Vault', `Failed vault unlock attempt #${newAttempts}`);

        if (newAttempts >= 5) {
          setLockoutTimer(30);
          setErrorMsg('Security Lockout Active: Too many failed attempts. Please wait 30 seconds.');
        } else {
          setErrorMsg(`Incorrect Password/PIN. (${5 - newAttempts} attempts remaining)`);
        }
      }
    } catch {
      setErrorMsg('PIN Verification error.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setErrorMsg('');

    try {
      const isOldValid = await verifyPin(oldPin, currentPin);
      if (!isOldValid) {
        setErrorMsg('Current password does not match.');
        setIsVerifying(false);
        return;
      }
      if (newPin.length < 4) {
        setErrorMsg('New password must be at least 4 characters long.');
        setIsVerifying(false);
        return;
      }
      if (newPin !== confirmPin) {
        setErrorMsg('New passwords do not match.');
        setIsVerifying(false);
        return;
      }

      const newHash = await hashPin(newPin);
      onUpdatePin(newHash);
      setChangePinSuccess(true);
      setErrorMsg('');
      setTimeout(() => {
        setChangePinSuccess(false);
        setIsChangingPin(false);
        setOldPin('');
        setNewPin('');
        setConfirmPin('');
      }, 1500);
    } catch {
      setErrorMsg('Failed to update vault password.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-amber-950/60 via-slate-900 to-amber-900/40 border-b border-amber-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg ${isUnlocked ? 'bg-emerald-600' : 'bg-amber-600'}`}>
              {isUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Non-GST Protected Vault</h2>
              <p className="text-xs text-amber-200/80">Secret Non-GST Sales, Purchases & Ledgers</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {isUnlocked ? (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                <Unlock className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-400">Vault is Currently UNLOCKED</h3>
                <p className="text-xs text-slate-300 mt-1">
                  You can view and record all Non-GST Sales, Purchases, and Non-GST Customer/Manufacturer Ledgers.
                </p>
              </div>

              {!isChangingPin ? (
                <div className="pt-2 flex flex-col gap-2">
                  <button
                    onClick={() => setIsChangingPin(true)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center justify-center gap-2 transition-all"
                  >
                    <KeyRound className="w-4 h-4 text-amber-400" />
                    <span>Change Vault Password / PIN</span>
                  </button>
                  <button
                    onClick={() => {
                      onLock();
                      onClose();
                    }}
                    className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock Vault Now</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-200">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Enter your secret password or PIN to unlock Non-GST transactions. (Default Password is <strong>1234</strong>)
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Vault Password / PIN</label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter password (e.g. 1234)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white tracking-widest focus:ring-2 focus:ring-amber-500 focus:outline-none pr-10"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs text-center font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-2"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Unlock Vault</span>
                </button>
              </div>
            </form>
          )}

          {/* Change PIN Form */}
          {isChangingPin && (
            <form onSubmit={handleChangePinSubmit} className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Set New Password</h4>

              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-slate-400">Current Password</label>
                  <input
                    type="password"
                    value={oldPin}
                    onChange={(e) => setOldPin(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400">New Password</label>
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
              </div>

              {changePinSuccess && (
                <div className="p-2 rounded bg-emerald-950 border border-emerald-700 text-emerald-300 text-xs flex items-center justify-center gap-2 font-medium">
                  <Check className="w-4 h-4" />
                  <span>Password Changed Successfully!</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChangingPin(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 text-xs rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg"
                >
                  Save New Password
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
