import React, { useState, useEffect } from 'react';
import { X, Smartphone, Monitor, ShieldCheck, Share2, Copy, Check, Users, ArrowRight } from 'lucide-react';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const currentAppUrl = window.location.origin;

  // Listen for Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentAppUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden my-auto bg-[#FAF8F5] border border-amber-500/30 shadow-2xl text-slate-800">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F4EFE6] border-b border-[#E0D7C8] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-amber-500 to-amber-700 flex items-center justify-center text-white shadow-sm">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">How to Install & Use Jainam ERP</h2>
              <p className="text-xs text-slate-600">Jainam ERP by JCA Services — Run as Desktop App, Mobile App, or share link</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-[#EAE2D2] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Share / Salesperson Link Box */}
          <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                <Share2 className="w-4 h-4 text-amber-700" />
                <span>Your App Web Address (URL)</span>
              </div>
              <p className="text-xs text-slate-600">
                Share this link with your team, salespersons, or open it on any mobile/PC connected to the internet or Wi-Fi.
              </p>
              <div className="text-xs font-mono bg-[#FAF8F5] text-amber-950 px-3 py-1.5 rounded-lg inline-block border border-[#DDD6C8] font-bold">
                {currentAppUrl}
              </div>
            </div>
            <button
              onClick={handleCopyLink}
              className="px-4 py-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-2xs shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Link Copied!' : 'Copy App Link'}</span>
            </button>
          </div>

          {/* Installation Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Windows / Desktop Laptop */}
            <div className="p-5 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <Monitor className="w-4 h-4 text-emerald-700" />
                <span>1. Windows PC / Laptop Installation</span>
              </div>
              <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Open Chrome or Microsoft Edge and go to <span className="text-indigo-900 font-mono font-semibold">{currentAppUrl}</span>
                </li>
                <li>
                  Look at the top right corner of the browser address bar for the <strong className="text-slate-900">Install App</strong> icon (or click the 3 dots menu <strong className="text-slate-900">⋮</strong>).
                </li>
                <li>
                  Select <strong className="text-emerald-800">"Install Jainam ERP"</strong> or <strong className="text-emerald-800">"Save & Share &rarr; Install page as app"</strong>.
                </li>
                <li>
                  Check <strong className="text-slate-900 font-semibold">"Open as window"</strong> and click Install.
                </li>
              </ol>
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-900">
                ✨ A Desktop icon named <strong>"Jainam ERP"</strong> will appear on your computer desktop! Double-click anytime to open directly like Tally/Excel!
              </div>
            </div>

            {/* Android / iPhone Mobile */}
            <div className="p-5 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 text-indigo-900 font-bold text-sm">
                <Smartphone className="w-4 h-4 text-indigo-700" />
                <span>2. Mobile Phone Installation (Android & iPhone)</span>
              </div>
              <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Open the link in <strong className="text-slate-900">Google Chrome</strong> (Android) or <strong className="text-slate-900">Safari</strong> (iPhone).
                </li>
                <li>
                  <strong>On Android:</strong> Tap the 3-dots menu <strong className="text-slate-900">⋮</strong> and select <strong className="text-indigo-800">"Add to Home Screen"</strong> or <strong className="text-indigo-800">"Install App"</strong>.
                </li>
                <li>
                  <strong>On iPhone:</strong> Tap the <strong className="text-slate-900">Share button</strong> (square with up arrow) at the bottom and tap <strong className="text-indigo-800">"Add to Home Screen"</strong>.
                </li>
              </ol>
              <div className="p-2.5 bg-indigo-50 border border-indigo-200 rounded-lg text-[11px] text-indigo-900">
                📱 It creates a mobile app icon on your phone home screen! Works full screen on touch devices.
              </div>
            </div>
          </div>

          {/* Salesperson Access & Data Security */}
          <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <Users className="w-4 h-4 text-amber-700" />
              <span>3. Salesperson Access & Non-GST Vault Protection</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              You can give this URL to your Salesperson. They can open it on their mobile phone to view <strong>Customer Outstanding Ledgers</strong> and send WhatsApp Reminders while on customer visits!
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-700 bg-[#FAF8F5] p-3 rounded-lg border border-[#E0D7C8]">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                <strong>Non-GST Data Privacy:</strong> All Non-GST transactions and secret ledgers remain locked behind a <strong>Password Vault (PIN)</strong>, ensuring salespersons or external users cannot view hidden non-GST transactions unless you enter your secret password!
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F4EFE6] border-t border-[#E0D7C8] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
          >
            <span>Got It, Let's Start</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
