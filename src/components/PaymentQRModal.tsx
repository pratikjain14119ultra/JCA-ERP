import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  QrCode,
  Copy,
  Check,
  MessageSquare,
  Building,
  Printer,
  X,
  ShieldCheck,
  Smartphone,
  ExternalLink,
} from 'lucide-react';

interface Props {
  bill?: Bill | null;
  customer?: Party | null;
  amountToPay?: number;
  onClose: () => void;
}

export const PaymentQRModal: React.FC<Props> = ({
  bill,
  customer,
  amountToPay,
  onClose,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);

  const configuredBank = (() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('jpack_company_bank_details') : null;
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })();

  const companyTitle =
    (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP';

  const initialAmount = amountToPay ?? bill?.customerBalanceDue ?? bill?.grandTotal ?? 0;
  const [customAmount, setCustomAmount] = useState<number>(initialAmount);
  const [customUpiId, setCustomUpiId] = useState<string>(configuredBank.upiId || '');

  const partyName = customer?.name || bill?.customerName || 'Valued Client';
  const billRef = bill?.billNumber || 'PAYMENT-RECEIPT';

  const upiName = configuredBank.accountHolderName || companyTitle;
  const amount = customAmount > 0 ? customAmount : initialAmount;
  
  // Standard NPCI UPI URI deep-link string
  const upiString = customUpiId
    ? `upi://pay?pa=${encodeURIComponent(customUpiId)}&pn=${encodeURIComponent(
        upiName
      )}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Bill ${billRef}`)}`
    : '';

  // Live QR Code image URL via QRServer API
  const qrImageUrl = upiString
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
        upiString
      )}&color=243333&bgcolor=ffffff&margin=1`
    : '';

  const bankDetailsText = [
    configuredBank.bankName ? `Bank Name: ${configuredBank.bankName}` : '',
    configuredBank.accountHolderName ? `Account Name: ${configuredBank.accountHolderName}` : '',
    configuredBank.accountNumber ? `Account No: ${configuredBank.accountNumber}` : '',
    configuredBank.ifscCode ? `IFSC Code: ${configuredBank.ifscCode}` : '',
    configuredBank.branchName ? `Branch: ${configuredBank.branchName}` : '',
  ]
    .filter(Boolean)
    .join('\n') || 'Configure your company bank details in Print & Bank Settings.';

  const handleCopyUpi = () => {
    if (!customUpiId) return;
    navigator.clipboard.writeText(customUpiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleCopyDeepLink = () => {
    if (!upiString) return;
    navigator.clipboard.writeText(upiString);
    setCopiedDeepLink(true);
    setTimeout(() => setCopiedDeepLink(false), 2000);
  };

  const handleCopyBank = () => {
    navigator.clipboard.writeText(bankDetailsText);
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 2000);
  };

  const handleShareWhatsapp = () => {
    const phone = customer?.whatsappNumbers || customer?.phone || bill?.customerWhatsapp || '';
    const cleanPhone = phone.replace(/[^0-9]/g, '');

    const billTotalFormatted = bill?.totalSaleAmount !== undefined ? formatCurrency(bill.totalSaleAmount) : formatCurrency(amount);
    const balanceDueFormatted = bill?.customerBalanceDue !== undefined ? formatCurrency(bill.customerBalanceDue) : formatCurrency(amount);

    const upiSection = customUpiId ? `\n\n*Pay via UPI ID:* ${customUpiId}\n*UPI Payment Link:* ${upiString}` : '';
    const bankSection = configuredBank.accountNumber ? `\n\n*Bank Transfer (NEFT/RTGS):*\n${bankDetailsText}` : '';

    const message = `Hello ${partyName},\n\nPayment Details from *${companyTitle}*:\n\n*Invoice Ref:* ${billRef}\n*Bill Total:* ${billTotalFormatted}\n*Balance Due:* ${balanceDueFormatted}\n*Amount Requested:* ${formatCurrency(amount)}${upiSection}${bankSection}\n\nThank you for your business!`;

    const targetUrl = cleanPhone
      ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(targetUrl, '_blank');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="printable-statement-sheet bg-white rounded-2xl shadow-2xl max-w-lg w-full text-slate-800 border border-slate-100 my-4 overflow-hidden"
      >
        {/* Header */}
        <div className="bg-[#243333] px-6 py-4 text-white flex justify-between items-center border-b border-[#C87D4B]/40">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#D48853] bg-[#C87D4B]/15 px-2 py-0.5 rounded-full border border-[#C87D4B]/40">
              INSTANT UPI & BANK PAYMENT
            </span>
            <h3 className="font-extrabold text-base flex items-center gap-2 mt-0.5">
              <QrCode className="w-5 h-5 text-[#C87D4B]" />
              <span>Scan & Pay - {companyTitle}</span>
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Amount & UPI Config Display */}
          <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/60 pb-2">
              <div>
                <span className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider block">
                  Payment for {partyName}
                </span>
                <p className="text-[11px] text-emerald-700 font-medium">Invoice Ref: {billRef}</p>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-emerald-700 uppercase block">Amount Due</span>
                <div className="text-2xl font-black text-emerald-950 font-mono">
                  {formatCurrency(amount)}
                </div>
              </div>
            </div>

            {/* Editable Amount or UPI ID Controls */}
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div>
                <label className="block text-[10px] font-bold text-emerald-900 uppercase mb-0.5">
                  Pay Amount (₹)
                </label>
                <input
                  type="number"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg text-emerald-950 font-black text-sm"
                  min="1"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-emerald-900 uppercase mb-0.5">
                  VPA / UPI ID
                </label>
                <input
                  type="text"
                  value={customUpiId}
                  onChange={(e) => setCustomUpiId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg text-emerald-950 font-bold text-xs"
                />
              </div>
            </div>
          </div>

          {/* Direct Mobile UPI Deep-Link Button */}
          <a
            href={upiString}
            className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl shadow-md transition-all font-black text-xs uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer border border-emerald-500"
          >
            <Smartphone className="w-4 h-4 animate-bounce" />
            <span>Pay Directly via Mobile UPI App (GPay / PhonePe / Paytm)</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          {/* QR Code Container */}
          <div className="flex flex-col items-center justify-center space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            {qrImageUrl ? (
              <div className="p-3 bg-white rounded-2xl shadow-md border border-slate-200 flex flex-col items-center">
                <img
                  src={qrImageUrl}
                  alt="UPI Payment QR Code"
                  className="w-48 h-48 object-contain rounded-lg"
                />
                <span className="text-[10px] font-bold text-slate-500 mt-2 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified NPCI UPI QR • Scannable with any UPI App</span>
                </span>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 font-semibold">
                Enter your UPI ID above or configure Bank Details in Settings to generate a payment QR code.
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                <span>GPay</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                <span>PhonePe</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-teal-600" />
                <span>Paytm</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-purple-600" />
                <span>BHIM</span>
              </span>
            </div>
          </div>

          {/* Deep Link Display & Copy Actions */}
          <div className="bg-slate-900 text-slate-200 p-3 rounded-xl space-y-1.5 border border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
              <span>UPI Deep Link (NPCI Spec)</span>
              <button
                type="button"
                onClick={handleCopyDeepLink}
                className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedDeepLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedDeepLink ? 'Copied Link!' : 'Copy Link'}</span>
              </button>
            </div>
            <div className="font-mono text-[10px] text-emerald-300 break-all bg-slate-950/80 p-2 rounded-md border border-slate-800/80">
              {upiString || 'Enter UPI ID above to generate deep-link'}
            </div>
          </div>

          {/* Quick Copy Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleCopyUpi}
              className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl border border-slate-200 text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-1"
            >
              <div className="flex items-center gap-1.5">
                {copiedUpi ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4 text-slate-600" />
                )}
                <span>{copiedUpi ? 'UPI Copied!' : 'Copy UPI ID'}</span>
              </div>
              <span className="text-[10px] font-mono font-normal text-slate-500">{customUpiId || 'Not configured'}</span>
            </button>

            <button
              onClick={handleCopyBank}
              className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl border border-slate-200 text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-1"
            >
              <div className="flex items-center gap-1.5">
                {copiedBank ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Building className="w-4 h-4 text-slate-600" />
                )}
                <span>{copiedBank ? 'Bank Copied!' : 'Copy Bank A/C'}</span>
              </div>
              <span className="text-[10px] font-mono font-normal text-slate-500">
                {configuredBank.bankName || 'Configure in Settings'}
              </span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
            <button
              onClick={handleShareWhatsapp}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Share via WhatsApp</span>
            </button>

            <button
              onClick={() => window.print()}
              className="px-4 py-3 bg-slate-900 hover:bg-black text-white text-xs font-extrabold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print Slip</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
