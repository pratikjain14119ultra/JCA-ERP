import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  Unlock,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  AlertTriangle,
  Mail,
  CheckCircle2,
  Clock,
  Fingerprint,
} from 'lucide-react';
import {
  getStoredAdminPin,
  setAdminLockSessionActive,
  generateRecoveryOtp,
  resetAdminPinWithOtp,
  resetAdminPinWithMasterKey,
  MASTER_SUPER_SECRET_RECOVERY_KEY,
  ADMIN_RECOVERY_EMAIL,
} from './AdminLockModal';
import { recordAuditLog } from '../utils/auditLogger';
import { JainamErpLogo } from './JainamErpLogo';

interface SessionLockOverlayProps {
  isLocked: boolean;
  onUnlock: () => void;
}

export const SessionLockOverlay: React.FC<SessionLockOverlayProps> = ({
  isLocked,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [showEmergencyReset, setShowEmergencyReset] = useState(false);
  const [resetMethod, setResetMethod] = useState<'email' | 'master_key'>('email');

  // Recovery States
  const [recoveryEmail, setRecoveryEmail] = useState(ADMIN_RECOVERY_EMAIL);
  const [otpData, setOtpData] = useState<{ otp: string; expiresAt: number } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState('');
  const [masterKeyInput, setMasterKeyInput] = useState('');

  if (!isLocked) return null;

  const currentStoredPin = getStoredAdminPin();

  const handleVerify = (candidatePin?: string) => {
    const pinToTest = candidatePin || pin;
    if (pinToTest.trim() === currentStoredPin) {
      setError('');
      setPin('');
      setAdminLockSessionActive();
      recordAuditLog(
        'ADMIN_LOCK_UNLOCKED',
        'Security',
        'ERP Session resumed successfully from 15-minute Inactivity Auto-Lock.',
        undefined,
        { reason: 'INACTIVITY_LOCK_RESUMED' },
        'Super Admin (PIN Verified)',
        'info'
      );
      onUnlock();
    } else {
      setError('Incorrect Admin Security PIN. Access Denied.');
      setPin('');
    }
  };

  const handleKeypadPress = (val: string) => {
    if (pin.length < 6) {
      const nextPin = pin + val;
      setPin(nextPin);
      if (nextPin.length === currentStoredPin.length) {
        if (nextPin === currentStoredPin) {
          handleVerify(nextPin);
        } else {
          setError('Incorrect Admin Security PIN.');
          setPin('');
        }
      }
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleSendOtp = () => {
    setRecoveryError('');
    setRecoverySuccess('');
    const data = generateRecoveryOtp(recoveryEmail);
    setOtpData(data);
  };

  const handleResetViaOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError('');
    setRecoverySuccess('');
    if (!otpInput.trim()) {
      setRecoveryError('Enter the 6-digit OTP code.');
      return;
    }
    if (newPin.trim().length < 4) {
      setRecoveryError('New PIN must be at least 4 digits.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setRecoveryError('PINs do not match.');
      return;
    }

    const ok = resetAdminPinWithOtp(otpInput.trim(), newPin.trim());
    if (ok) {
      setRecoverySuccess('PIN reset successfully! You can now unlock the session.');
      setTimeout(() => {
        setShowEmergencyReset(false);
        setOtpData(null);
        setOtpInput('');
        setNewPin('');
        setConfirmPin('');
      }, 1500);
    } else {
      setRecoveryError('Invalid or expired OTP code.');
    }
  };

  const handleResetViaMasterKey = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError('');
    setRecoverySuccess('');
    if (!masterKeyInput.trim()) {
      setRecoveryError('Enter Master Super-Secret Recovery Key.');
      return;
    }
    if (newPin.trim().length < 4) {
      setRecoveryError('New PIN must be at least 4 digits.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setRecoveryError('PINs do not match.');
      return;
    }

    const ok = resetAdminPinWithMasterKey(masterKeyInput.trim(), newPin.trim());
    if (ok) {
      setRecoverySuccess('PIN reset successfully via Master Key!');
      setTimeout(() => {
        setShowEmergencyReset(false);
        setMasterKeyInput('');
        setNewPin('');
        setConfirmPin('');
      }, 1500);
    } else {
      setRecoveryError('Invalid Master Super-Secret Key.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2626]/75 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#D8DCDD] overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 bg-[#243333] text-white border-b border-[#1A2626] text-center space-y-2.5">
          <div className="flex justify-center">
            <JainamErpLogo size={48} showText={true} showSubtitle={true} theme="dark" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm tracking-tight text-white flex items-center justify-center gap-1.5">
              <Lock className="w-4 h-4 text-[#C87D4B]" />
              <span>ERP Session Locked</span>
              <span className="text-[10px] bg-[#1A2626] text-[#C87D4B] border border-[#C87D4B]/40 px-2 py-0.5 rounded-full font-mono">
                15-MIN INACTIVITY
              </span>
            </h3>
            <p className="text-xs text-[#D8DCDD] mt-0.5">
              No user activity detected for 15+ minutes. Enter Admin PIN to resume work.
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {!showEmergencyReset ? (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <span className="text-xs font-extrabold text-slate-700">Enter Master Admin PIN</span>
                <p className="text-[11px] text-slate-400">Default PIN is <code className="font-mono font-bold text-slate-700 bg-slate-100 px-1 py-0.2 rounded">9999</code></p>
              </div>

              {/* PIN Digits Display */}
              <div className="flex items-center justify-center gap-3 py-1">
                {[0, 1, 2, 3].map((idx) => {
                  const filled = pin.length > idx;
                  return (
                    <div
                      key={idx}
                      className={`w-11 h-12 rounded-2xl border-2 flex items-center justify-center text-lg font-black transition-all ${
                        filled
                          ? 'border-indigo-600 bg-indigo-50/60 text-indigo-900 scale-105 shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-300'
                      }`}
                    >
                      {filled ? (showPin ? pin[idx] : '●') : '○'}
                    </div>
                  );
                })}
              </div>

              {error && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl text-center">
                  {error}
                </div>
              )}

              {/* Keypad */}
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
                    setShowEmergencyReset(true);
                    setError('');
                  }}
                  className="text-[11px] font-extrabold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Forgot PIN? Emergency Reset</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleVerify()}
                  className="px-5 py-2 bg-[#C87D4B] hover:bg-[#D48853] text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock</span>
                </button>
              </div>
            </div>
          ) : (
            /* Emergency Reset Drawer */
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h5 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Emergency PIN Recovery</span>
                </h5>
                <button
                  type="button"
                  onClick={() => setShowEmergencyReset(false)}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Back to Keypad
                </button>
              </div>

              {recoverySuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{recoverySuccess}</span>
                </div>
              )}

              {recoveryError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{recoveryError}</span>
                </div>
              )}

              <div className="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setResetMethod('email')}
                  className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                    resetMethod === 'email' ? 'bg-white text-indigo-600 shadow-2xs font-extrabold' : 'text-slate-600'
                  }`}
                >
                  Email OTP
                </button>
                <button
                  type="button"
                  onClick={() => setResetMethod('master_key')}
                  className={`flex-1 py-1 rounded-lg transition-all cursor-pointer ${
                    resetMethod === 'master_key' ? 'bg-white text-rose-600 shadow-2xs font-extrabold' : 'text-slate-600'
                  }`}
                >
                  Master Key
                </button>
              </div>

              {resetMethod === 'email' ? (
                <form onSubmit={handleResetViaOtp} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder="Admin email"
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shrink-0"
                    >
                      Send OTP
                    </button>
                  </div>

                  {otpData && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                      Dispatched OTP Code: <strong className="font-mono text-indigo-700 text-xs">{otpData.otp}</strong>
                    </div>
                  )}

                  <input
                    type="text"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      maxLength={8}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="New PIN"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                    />
                    <input
                      type="password"
                      maxLength={8}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value)}
                      placeholder="Confirm"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs"
                  >
                    Verify & Reset PIN
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetViaMasterKey} className="space-y-3">
                  <input
                    type="text"
                    value={masterKeyInput}
                    onChange={(e) => setMasterKeyInput(e.target.value)}
                    placeholder="Enter Master Vault Key"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                  />
                  <div className="text-[10px] text-slate-500 font-mono">
                    Hint: Root key is <code className="bg-slate-100 px-1 py-0.2 rounded font-bold text-slate-800">{MASTER_SUPER_SECRET_RECOVERY_KEY}</code>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      maxLength={8}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="New PIN"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                    />
                    <input
                      type="password"
                      maxLength={8}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value)}
                      placeholder="Confirm"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs"
                  >
                    Authorize Master Reset
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
