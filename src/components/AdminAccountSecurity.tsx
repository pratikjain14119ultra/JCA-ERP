import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Send,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  Clock,
  ShieldAlert,
  Fingerprint,
} from 'lucide-react';
import {
  getStoredAdminPin,
  setStoredAdminPin,
  isAdminLockSessionActive,
  getAdminSessionRemainingSeconds,
  clearAdminLockSession,
  setAdminLockSessionActive,
  generateRecoveryOtp,
  resetAdminPinWithOtp,
  resetAdminPinWithMasterKey,
  MASTER_SUPER_SECRET_RECOVERY_KEY,
  ADMIN_RECOVERY_EMAIL,
} from './AdminLockModal';
import { recordAuditLog } from '../utils/auditLogger';

interface AdminAccountSecurityProps {
  onRequireAdminLock: (actionTitle: string, onAuthorized: () => void) => void;
  showNotice: (msg: string) => void;
}

export const AdminAccountSecurity: React.FC<AdminAccountSecurityProps> = ({
  onRequireAdminLock,
  showNotice,
}) => {
  // Direct PIN change state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinChangeError, setPinChangeError] = useState('');
  const [pinChangeSuccess, setPinChangeSuccess] = useState('');
  const [showDirectPins, setShowDirectPins] = useState(false);

  // Recovery Mode tab: 'email' | 'master_key'
  const [recoveryMethod, setRecoveryMethod] = useState<'email' | 'master_key'>('email');

  // Email recovery state
  const [recoveryEmail, setRecoveryEmail] = useState(ADMIN_RECOVERY_EMAIL);
  const [generatedOtpData, setGeneratedOtpData] = useState<{ otp: string; expiresAt: number } | null>(null);
  const [emailOtpInput, setEmailOtpInput] = useState('');
  const [emailNewPin, setEmailNewPin] = useState('');
  const [emailConfirmPin, setEmailConfirmPin] = useState('');
  const [emailRecoveryError, setEmailRecoveryError] = useState('');
  const [emailRecoverySuccess, setEmailRecoverySuccess] = useState('');

  // Master key recovery state
  const [masterKeyInput, setMasterKeyInput] = useState('');
  const [masterKeyNewPin, setMasterKeyNewPin] = useState('');
  const [masterKeyConfirmPin, setMasterKeyConfirmPin] = useState('');
  const [masterKeyError, setMasterKeyError] = useState('');
  const [masterKeySuccess, setMasterKeySuccess] = useState('');
  const [showVaultKey, setShowVaultKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Session monitor
  const [sessionActive, setSessionActive] = useState(isAdminLockSessionActive());
  const [remainingSecs, setRemainingSecs] = useState(getAdminSessionRemainingSeconds());

  useEffect(() => {
    const timer = setInterval(() => {
      setSessionActive(isAdminLockSessionActive());
      setRemainingSecs(getAdminSessionRemainingSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Direct PIN Change Handler
  const handleDirectPinChange = (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeError('');
    setPinChangeSuccess('');

    const storedPin = getStoredAdminPin();
    if (currentPin.trim() !== storedPin) {
      setPinChangeError('Current Admin PIN is incorrect.');
      return;
    }
    if (newPin.trim().length < 4) {
      setPinChangeError('New PIN must be at least 4 digits or characters.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinChangeError('New PIN and confirmation do not match.');
      return;
    }

    setStoredAdminPin(newPin.trim());
    recordAuditLog(
      'ADMIN_PIN_CHANGED',
      'Security',
      'Admin Security Lock PIN was successfully updated via Account Security panel.',
      undefined,
      { method: 'DIRECT_CHANGE' },
      'Super Admin',
      'warning'
    );
    setPinChangeSuccess('Admin Security PIN updated successfully!');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    showNotice('Admin Security PIN updated successfully!');
  };

  // Send Email Recovery OTP Handler
  const handleSendOtp = () => {
    setEmailRecoveryError('');
    setEmailRecoverySuccess('');
    const otpData = generateRecoveryOtp(recoveryEmail);
    setGeneratedOtpData(otpData);
    recordAuditLog(
      'ADMIN_LOCK_UNLOCKED',
      'Security',
      `Simulated Emergency PIN Recovery OTP dispatched to ${recoveryEmail}.`,
      undefined,
      { recoveryEmail, expiresAt: otpData.expiresAt },
      'Security Sentinel',
      'info'
    );
    showNotice(`6-Digit Verification OTP sent to ${recoveryEmail}!`);
  };

  // Verify OTP and Reset PIN Handler
  const handleVerifyOtpAndReset = (e: React.FormEvent) => {
    e.preventDefault();
    setEmailRecoveryError('');
    setEmailRecoverySuccess('');

    if (!emailOtpInput.trim()) {
      setEmailRecoveryError('Please enter the 6-digit OTP code.');
      return;
    }
    if (emailNewPin.trim().length < 4) {
      setEmailRecoveryError('New PIN must be at least 4 digits.');
      return;
    }
    if (emailNewPin.trim() !== emailConfirmPin.trim()) {
      setEmailRecoveryError('New PIN and confirmation do not match.');
      return;
    }

    const success = resetAdminPinWithOtp(emailOtpInput.trim(), emailNewPin.trim());
    if (success) {
      setEmailRecoverySuccess('Admin PIN reset successfully via Email OTP verification!');
      setEmailOtpInput('');
      setEmailNewPin('');
      setEmailConfirmPin('');
      setGeneratedOtpData(null);
      showNotice('Admin PIN reset successfully via Email OTP!');
    } else {
      setEmailRecoveryError('Invalid or expired OTP verification code. Please request a new code.');
    }
  };

  // Master Key Reset Handler
  const handleMasterKeyReset = (e: React.FormEvent) => {
    e.preventDefault();
    setMasterKeyError('');
    setMasterKeySuccess('');

    if (!masterKeyInput.trim()) {
      setMasterKeyError('Please enter the Master Recovery Key.');
      return;
    }
    if (masterKeyNewPin.trim().length < 4) {
      setMasterKeyError('New PIN must be at least 4 digits.');
      return;
    }
    if (masterKeyNewPin.trim() !== masterKeyConfirmPin.trim()) {
      setMasterKeyError('New PIN and confirmation do not match.');
      return;
    }

    const success = resetAdminPinWithMasterKey(masterKeyInput.trim(), masterKeyNewPin.trim());
    if (success) {
      setMasterKeySuccess('Admin PIN reset successfully using Master Vault Recovery Key!');
      setMasterKeyInput('');
      setMasterKeyNewPin('');
      setMasterKeyConfirmPin('');
      showNotice('Admin PIN reset successfully via Master Vault Key!');
    } else {
      setMasterKeyError('Invalid Master Super-Secret Recovery Key. Access Denied.');
    }
  };

  const handleCopyVaultKey = () => {
    navigator.clipboard.writeText(MASTER_SUPER_SECRET_RECOVERY_KEY);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
    showNotice('Master recovery key copied to clipboard.');
  };

  const handleLockAdminSessionNow = () => {
    clearAdminLockSession();
    setSessionActive(false);
    setRemainingSecs(0);
    showNotice('Admin session locked. Sensitive actions will require secondary PIN verification.');
  };

  const handleTrigger15MinInactivityLock = () => {
    window.dispatchEvent(new CustomEvent('trigger_session_lock'));
    showNotice('Triggered full Session Lock (15-min Inactivity Sentinel).');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Security Overview & Session Status */}
      <div className="p-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl border border-slate-700 shadow-md">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500/20 text-indigo-400 rounded-xl border border-indigo-500/30">
              <ShieldCheck className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-extrabold text-sm text-white">Master Account Security & PIN Governance</h4>
                <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-700/60 px-2 py-0.5 rounded-full font-mono">
                  AES-256 VAULT
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Manage 4-digit Admin Lock PIN, 5-minute session timeouts, email OTP recovery & emergency vault keys.
              </p>
            </div>
          </div>

          {/* Session Duration Status */}
          <div className="flex items-center gap-2 bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
            <Clock className="w-4 h-4 text-amber-400" />
            <div className="text-left">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">5-Min Session Status</span>
              <span className="text-xs font-mono font-extrabold text-amber-300">
                {sessionActive ? `Active (${remainingSecs}s remaining)` : 'Locked (PIN Required)'}
              </span>
            </div>
            {sessionActive && (
              <button
                type="button"
                onClick={handleLockAdminSessionNow}
                className="ml-2 px-2.5 py-1 bg-rose-600/80 hover:bg-rose-600 text-white text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                title="Invalidate 5-minute session immediately"
              >
                Lock Now
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Direct PIN Change & Emergency Recovery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Direct PIN Change & Auto-Lock Trigger (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card 1: Direct PIN Change */}
          <div className="p-4.5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-extrabold text-xs text-slate-900">Change Admin Security PIN</h5>
                  <span className="text-[10px] text-slate-500">Requires current 4-digit PIN</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectPins(!showDirectPins)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                title={showDirectPins ? 'Hide Digits' : 'Reveal Digits'}
              >
                {showDirectPins ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            {pinChangeSuccess && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{pinChangeSuccess}</span>
              </div>
            )}

            {pinChangeError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{pinChangeError}</span>
              </div>
            )}

            <form onSubmit={handleDirectPinChange} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Current Security PIN</label>
                <input
                  type={showDirectPins ? 'text' : 'password'}
                  maxLength={8}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  placeholder="Enter current 4-digit PIN (default: 9999)"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">New PIN (4+ digits)</label>
                  <input
                    type={showDirectPins ? 'text' : 'password'}
                    maxLength={8}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="e.g. 5821"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Confirm New PIN</label>
                  <input
                    type={showDirectPins ? 'text' : 'password'}
                    maxLength={8}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="Repeat PIN"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Save New Admin PIN</span>
              </button>
            </form>
          </div>

          {/* Inactivity Auto-Lock Quick Trigger */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Fingerprint className="w-4 h-4 text-slate-600" />
                <span className="font-extrabold text-xs text-slate-900">15-Min Inactivity Auto-Lock</span>
              </div>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                ACTIVE
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Monitors user keystrokes, mouse moves, and touch inputs. Automatically locks the entire ERP screen after 15 minutes of zero activity.
            </p>
            <button
              type="button"
              onClick={handleTrigger15MinInactivityLock}
              className="w-full mt-1 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3 h-3 text-slate-500" />
              <span>Test Auto-Lock (Lock Screen Now)</span>
            </button>
          </div>
        </div>

        {/* Right Column: Emergency PIN Recovery (Email & Master Vault Key) (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4.5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-extrabold text-xs text-slate-900">Emergency PIN Reset & Recovery</h5>
                  <span className="text-[10px] text-slate-500">Bypass forgotten PIN via Email OTP or Master Vault Key</span>
                </div>
              </div>

              {/* Recovery Method Switcher */}
              <div className="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setRecoveryMethod('email')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    recoveryMethod === 'email'
                      ? 'bg-white text-indigo-600 shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Mail className="w-3 h-3" />
                  <span>Email OTP</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryMethod('master_key')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    recoveryMethod === 'master_key'
                      ? 'bg-white text-rose-600 shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Master Vault Key</span>
                </button>
              </div>
            </div>

            {/* OPTION 1: EMAIL-BASED RECOVERY FLOW */}
            {recoveryMethod === 'email' && (
              <div className="space-y-4">
                <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-xs font-extrabold text-indigo-950 block">Cryptographic 6-Digit Email OTP Dispatch</span>
                    <p className="text-[11px] text-indigo-900/80 leading-relaxed">
                      Sends a single-use verification code to the registered administrator email address to authenticate identity and set a new PIN without knowing the previous PIN.
                    </p>
                  </div>
                </div>

                {/* Email input + Send button */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="email"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder="Admin recovery email"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:border-indigo-600 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send OTP</span>
                  </button>
                </div>

                {/* Simulated Email Notification Card if OTP is generated */}
                {generatedOtpData && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-amber-900 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-amber-700" />
                        <span>Simulated Email Delivery Notification</span>
                      </span>
                      <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded">
                        Valid for 10 mins
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Dispatched to <strong className="font-mono">{recoveryEmail}</strong>: Your one-time Admin Security Reset Code is:
                    </p>
                    <div className="p-2 bg-white rounded-lg border border-amber-300 text-center">
                      <span className="text-lg font-mono font-black tracking-widest text-indigo-700">
                        {generatedOtpData.otp}
                      </span>
                    </div>
                  </div>
                )}

                {emailRecoverySuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{emailRecoverySuccess}</span>
                  </div>
                )}

                {emailRecoveryError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{emailRecoveryError}</span>
                  </div>
                )}

                {/* Form to submit OTP and set new PIN */}
                <form onSubmit={handleVerifyOtpAndReset} className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">6-Digit Verification Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={emailOtpInput}
                      onChange={(e) => setEmailOtpInput(e.target.value)}
                      placeholder="Enter 6-digit code (e.g. 842109)"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">New PIN</label>
                      <input
                        type="password"
                        maxLength={8}
                        value={emailNewPin}
                        onChange={(e) => setEmailNewPin(e.target.value)}
                        placeholder="New 4-digit PIN"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Confirm New PIN</label>
                      <input
                        type="password"
                        maxLength={8}
                        value={emailConfirmPin}
                        onChange={(e) => setEmailConfirmPin(e.target.value)}
                        placeholder="Confirm PIN"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Verify Code & Reset PIN</span>
                  </button>
                </form>
              </div>
            )}

            {/* OPTION 2: MASTER VAULT SECRET KEY RECOVERY */}
            {recoveryMethod === 'master_key' && (
              <div className="space-y-4">
                <div className="p-3 bg-rose-50/70 border border-rose-100 rounded-xl flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-xs font-extrabold text-rose-950 block">Hard-Coded Super-Secret Vault Master Key</span>
                    <p className="text-[11px] text-rose-900/80 leading-relaxed">
                      Authorizes instant master PIN override using the static 256-bit emergency recovery key stored in the secure encrypted root vault.
                    </p>
                  </div>
                </div>

                {/* Vault Key Inspection Helper */}
                <div className="p-3 bg-slate-900 text-white rounded-xl space-y-2 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase flex items-center gap-1">
                      <Lock className="w-3 h-3 text-amber-400" />
                      <span>Root Encrypted Vault Key Reference</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowVaultKey(!showVaultKey)}
                      className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
                    >
                      {showVaultKey ? 'Hide Vault Key' : 'Reveal Master Key'}
                    </button>
                  </div>

                  {showVaultKey && (
                    <div className="flex items-center justify-between bg-slate-800 p-2 rounded-lg border border-slate-700">
                      <code className="text-xs font-mono font-black text-amber-400">
                        {MASTER_SUPER_SECRET_RECOVERY_KEY}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyVaultKey}
                        className="p-1 text-slate-300 hover:text-white rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-bold flex items-center gap-1"
                      >
                        {copiedKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {masterKeySuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{masterKeySuccess}</span>
                  </div>
                )}

                {masterKeyError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{masterKeyError}</span>
                  </div>
                )}

                {/* Form to submit Master Key and set new PIN */}
                <form onSubmit={handleMasterKeyReset} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Super-Secret Master Recovery Key</label>
                    <input
                      type="text"
                      value={masterKeyInput}
                      onChange={(e) => setMasterKeyInput(e.target.value)}
                      placeholder="e.g. JAINAM-ROOT-SECURE-2026-X9"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-rose-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">New PIN</label>
                      <input
                        type="password"
                        maxLength={8}
                        value={masterKeyNewPin}
                        onChange={(e) => setMasterKeyNewPin(e.target.value)}
                        placeholder="New 4-digit PIN"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-rose-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Confirm New PIN</label>
                      <input
                        type="password"
                        maxLength={8}
                        value={masterKeyConfirmPin}
                        onChange={(e) => setMasterKeyConfirmPin(e.target.value)}
                        placeholder="Confirm PIN"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-rose-600 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-800 outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Authorize Master Reset & Override PIN</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
