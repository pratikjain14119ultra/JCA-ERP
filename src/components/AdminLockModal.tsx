import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  X,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { recordAuditLog } from '../utils/auditLogger';
import { JainamErpLogo } from './JainamErpLogo';

interface AdminLockModalProps {
  isOpen: boolean;
  actionTitle: string;
  actionDescription?: string;
  severity?: 'warning' | 'critical';
  onSuccess: (authorizedBy: string) => void;
  onCancel: () => void;
}

const PIN_STORAGE_KEY = 'jainam_admin_lock_pin';
const SESSION_UNLOCK_KEY = 'jainam_admin_lock_session_expiry';
const OTP_STORAGE_KEY = 'jainam_admin_reset_otp';
const DEFAULT_PIN = '9999';
const SESSION_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const MASTER_SUPER_SECRET_RECOVERY_KEY = 'JAINAM-ROOT-SECURE-2026-X9';
export const ADMIN_RECOVERY_EMAIL = 'pratikjain14119ultra@gmail.com';

export function getStoredAdminPin(): string {
  if (typeof window === 'undefined') return DEFAULT_PIN;
  return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
}

export function setStoredAdminPin(newPin: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PIN_STORAGE_KEY, newPin);
}

/** Check if the Admin Lock currently has an active 5-minute unlocked session */
export function isAdminLockSessionActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const expiryStr = sessionStorage.getItem(SESSION_UNLOCK_KEY);
    if (!expiryStr) return false;
    const expiry = parseInt(expiryStr, 10);
    return !isNaN(expiry) && Date.now() < expiry;
  } catch {
    return false;
  }
}

/** Get remaining seconds on 5-minute admin session */
export function getAdminSessionRemainingSeconds(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const expiryStr = sessionStorage.getItem(SESSION_UNLOCK_KEY);
    if (!expiryStr) return 0;
    const expiry = parseInt(expiryStr, 10);
    const diff = Math.floor((expiry - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

/** Activate 5-minute unlocked session */
export function setAdminLockSessionActive(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, String(Date.now() + SESSION_DURATION_MS));
  } catch (e) {
    console.error('Failed to set admin lock session', e);
  }
}

/** Invalidate/clear the 5-minute session */
export function clearAdminLockSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch (e) {}
}

/** Generate and store a simulated 6-digit recovery OTP */
export function generateRecoveryOtp(email: string = ADMIN_RECOVERY_EMAIL): { otp: string; expiresAt: number } {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
  try {
    sessionStorage.setItem(OTP_STORAGE_KEY, JSON.stringify({ otp, expiresAt, email }));
  } catch (e) {}
  return { otp, expiresAt };
}

/** Verify if provided OTP is valid */
export function verifyRecoveryOtp(candidateOtp: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (Date.now() > data.expiresAt) return false;
    return data.otp.trim() === candidateOtp.trim();
  } catch {
    return false;
  }
}

/** Reset PIN via verified OTP */
export function resetAdminPinWithOtp(candidateOtp: string, newPin: string): boolean {
  if (!verifyRecoveryOtp(candidateOtp)) return false;
  if (!newPin || newPin.length < 4) return false;
  setStoredAdminPin(newPin);
  sessionStorage.removeItem(OTP_STORAGE_KEY);
  recordAuditLog(
    'ADMIN_PIN_CHANGED',
    'Security',
    'Admin Security PIN reset successfully via Email OTP recovery flow.',
    undefined,
    { method: 'EMAIL_OTP_RECOVERY' },
    'Super Admin (Email Recovery)',
    'warning'
  );
  return true;
}

/** Reset PIN via Super-Secret Master Recovery Key */
export function resetAdminPinWithMasterKey(masterKey: string, newPin: string): boolean {
  if (masterKey.trim() !== MASTER_SUPER_SECRET_RECOVERY_KEY) return false;
  if (!newPin || newPin.length < 4) return false;
  setStoredAdminPin(newPin);
  recordAuditLog(
    'ADMIN_PIN_CHANGED',
    'Security',
    'Admin Security PIN reset successfully using Super-Secret Master Vault Recovery Key.',
    undefined,
    { method: 'MASTER_KEY_VAULT' },
    'Root Super Admin (Master Key)',
    'critical'
  );
  return true;
}

export const AdminLockModal: React.FC<AdminLockModalProps> = ({
  isOpen,
  actionTitle,
  actionDescription,
  severity = 'critical',
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [changePinSuccess, setChangePinSuccess] = useState('');

  if (!isOpen) return null;

  const currentStoredPin = getStoredAdminPin();

  const handleVerifyPin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pin.trim() === currentStoredPin) {
      setError('');
      setAdminLockSessionActive();
      recordAuditLog(
        'ADMIN_LOCK_UNLOCKED',
        'Security',
        `Admin Secondary Lock unlocked for action: ${actionTitle} (5-min session active)`,
        undefined,
        { actionTitle, sessionDurationMinutes: 5 },
        'Super Admin (PIN Verified)',
        'warning'
      );
      onSuccess('Super Admin (PIN Verified)');
      setPin('');
    } else {
      setError('Incorrect Admin Security PIN. Access Denied.');
      setPin('');
    }
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPinInput !== currentStoredPin) {
      setError('Current PIN does not match.');
      return;
    }
    if (newPinInput.length < 4) {
      setError('New PIN must be at least 4 digits/characters.');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setError('New PIN and confirmation do not match.');
      return;
    }

    setStoredAdminPin(newPinInput);
    recordAuditLog(
      'ADMIN_PIN_CHANGED',
      'Security',
      'Master Admin Security PIN was updated.',
      undefined,
      undefined,
      'Super Admin',
      'warning'
    );
    setChangePinSuccess('Admin PIN successfully updated!');
    setError('');
    setTimeout(() => {
      setIsChangingPin(false);
      setChangePinSuccess('');
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
    }, 1500);
  };

  const handleKeypadPress = (val: string) => {
    if (pin.length < 6) {
      const nextPin = pin + val;
      setPin(nextPin);
      if (nextPin.length === currentStoredPin.length) {
        if (nextPin === currentStoredPin) {
          setError('');
          setAdminLockSessionActive();
          recordAuditLog(
            'ADMIN_LOCK_UNLOCKED',
            'Security',
            `Admin Secondary Lock unlocked for action: ${actionTitle} (5-min session active)`,
            undefined,
            { actionTitle, sessionDurationMinutes: 5 },
            'Super Admin (PIN Verified)',
            'warning'
          );
          onSuccess('Super Admin (PIN Verified)');
          setPin('');
        } else {
          setError('Incorrect PIN. Please try again.');
          setPin('');
        }
      }
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 font-sans"
      >
        <motion.div
          initial={{ scale: 0.95, y: 15 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.95, y: 15 }}
          className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
        >
          {/* Header */}
          <div className="p-4.5 border-b border-[#1A2626] bg-[#243333] text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <JainamErpLogo size={36} showText={false} theme="dark" />
              <div>
                <h4 className="font-extrabold text-sm tracking-tight flex items-center gap-1.5">
                  <span>Admin Security Lock</span>
                  <span className="text-[10px] bg-[#1A2626] text-[#C87D4B] px-2 py-0.5 rounded-full font-mono font-bold uppercase border border-[#C87D4B]/40">
                    High Privilege
                  </span>
                </h4>
                <p className="text-[11px] text-[#D8DCDD] mt-0.5">
                  Secondary PIN authorization required • Jainam ERP
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 text-[#D8DCDD] hover:text-white rounded-lg hover:bg-[#1A2626] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            {/* Guarded Action Banner */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-xs">
                <AlertTriangle className={`w-4 h-4 shrink-0 ${severity === 'critical' ? 'text-rose-600' : 'text-amber-600'}`} />
                <span>Target Action: {actionTitle}</span>
              </div>
              {actionDescription && (
                <p className="text-[11px] text-slate-600 pl-6 leading-relaxed">
                  {actionDescription}
                </p>
              )}
            </div>

            {!isChangingPin ? (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <span className="text-xs font-extrabold text-slate-700">Enter Secondary Admin PIN</span>
                  <p className="text-[11px] text-slate-500">
                    Default PIN is <code className="bg-slate-100 px-1 py-0.5 rounded font-mono font-bold text-slate-800">9999</code>
                  </p>
                </div>

                {/* PIN Display Digits */}
                <div className="flex items-center justify-center gap-3 py-1">
                  {[0, 1, 2, 3].map((idx) => {
                    const filled = pin.length > idx;
                    return (
                      <div
                        key={idx}
                        className={`w-11 h-12 rounded-xl border-2 flex items-center justify-center text-lg font-black transition-all ${
                          filled
                            ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 scale-105 shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-300'
                        }`}
                      >
                        {filled ? (showPin ? pin[idx] : '●') : '○'}
                      </div>
                    );
                  })}
                </div>

                {error && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-lg text-center animate-shake">
                    {error}
                  </div>
                )}

                {/* Numeric Keypad */}
                <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto pt-1">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeypadPress(digit)}
                      className="h-11 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 text-slate-800 font-black text-base transition-all border border-slate-200/80 active:scale-95 shadow-2xs cursor-pointer"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="h-11 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center transition-all border border-slate-200 active:scale-95 cursor-pointer"
                    title={showPin ? 'Hide PIN' : 'Reveal PIN'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadPress('0')}
                    className="h-11 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-800 font-black text-base transition-all border border-slate-200 active:scale-95 shadow-2xs cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="h-11 rounded-xl bg-slate-50 hover:bg-rose-50 hover:text-rose-600 text-slate-500 font-bold text-xs flex items-center justify-center transition-all border border-slate-200 active:scale-95 cursor-pointer"
                    title="Delete digit"
                  >
                    ⌫
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsChangingPin(true);
                      setError('');
                    }}
                    className="text-[11px] font-extrabold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Change PIN</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVerifyPin()}
                    className="px-5 py-2 bg-[#C87D4B] hover:bg-[#D48853] text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    Authorize Action
                  </button>
                </div>
              </div>
            ) : (
              /* Change PIN Form */
              <form onSubmit={handleChangePin} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h5 className="font-extrabold text-xs text-slate-800 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-600" />
                    <span>Change Admin Security PIN</span>
                  </h5>
                  <button
                    type="button"
                    onClick={() => setIsChangingPin(false)}
                    className="text-[11px] text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                  >
                    Back to Keypad
                  </button>
                </div>

                {changePinSuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{changePinSuccess}</span>
                  </div>
                )}

                {error && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-lg">
                    {error}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Current Security PIN</label>
                  <input
                    type="password"
                    value={currentPinInput}
                    onChange={(e) => setCurrentPinInput(e.target.value)}
                    placeholder="Enter current PIN"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">New PIN (4+ digits)</label>
                    <input
                      type="password"
                      value={newPinInput}
                      onChange={(e) => setNewPinInput(e.target.value)}
                      placeholder="e.g. 5821"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Confirm New PIN</label>
                    <input
                      type="password"
                      value={confirmPinInput}
                      onChange={(e) => setConfirmPinInput(e.target.value)}
                      placeholder="Repeat PIN"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsChangingPin(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl cursor-pointer shadow-xs"
                  >
                    Save New PIN
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
