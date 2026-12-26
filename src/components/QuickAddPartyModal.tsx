import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  UserPlus,
  Users,
  Factory,
  Building2,
  Phone,
  MessageSquare,
  MapPin,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ReceiptIndianRupee,
} from 'lucide-react';
import { Party, PaymentMode, TaxType, ManufacturerPaymentModeType } from '../types';
import { getSavedCities, rememberCity } from '../utils/citySuggestions';
import { notifyStorageSynced } from '../utils/storageSync';
import { recordOfflineAction } from './OfflineSyncManager';
import { recordAuditLog } from '../utils/auditLogger';

interface QuickAddPartyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddParty: (party: Party) => void;
  initialType?: 'customer' | 'manufacturer';
  existingCities?: string[];
  onStartSaleWithParty?: (party: Party) => void;
}

export const QuickAddPartyModal: React.FC<QuickAddPartyModalProps> = ({
  isOpen,
  onClose,
  onAddParty,
  initialType = 'customer',
  existingCities = [],
  onStartSaleWithParty,
}) => {
  const [partyType, setPartyType] = useState<'customer' | 'manufacturer'>(initialType);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumbers, setWhatsappNumbers] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [taxPreference, setTaxPreference] = useState<TaxType>('gst');
  const [paymentModeType, setPaymentModeType] = useState<ManufacturerPaymentModeType>('gst_bank');
  const [bankAccount, setBankAccount] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [qrCodeDetail, setQrCodeDetail] = useState('');
  const [preferredPaymentMode, setPreferredPaymentMode] = useState<PaymentMode>('bank_transfer');
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingBalanceType, setOpeningBalanceType] = useState<'debit' | 'credit'>('debit');
  const [creditLimit, setCreditLimit] = useState('');

  const [errors, setErrors] = useState<{ name?: string; phone?: string; gstin?: string }>({});
  const [createdParty, setCreatedParty] = useState<Party | null>(null);

  const citySuggestions = React.useMemo(() => {
    const merged = [...existingCities.map((c) => ({ city: c })), ...getSavedCities().map((c) => ({ city: c }))];
    return getSavedCities(merged);
  }, [existingCities, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setPartyType(initialType);
      setName('');
      setShortName('');
      setPhone('');
      setWhatsappNumbers('');
      setSameAsPhone(true);
      setCity('');
      setAddress('');
      setEmail('');
      setGstin('');
      setTaxPreference('gst');
      setPaymentModeType('gst_bank');
      setBankAccount('');
      setIfscCode('');
      setQrCodeDetail('');
      setPreferredPaymentMode('bank_transfer');
      setOpeningBalance('');
      setOpeningBalanceType(initialType === 'customer' ? 'debit' : 'credit');
      setCreditLimit('');
      setErrors({});
      setCreatedParty(null);
    }
  }, [isOpen, initialType]);

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (sameAsPhone) {
      setWhatsappNumbers(val);
    }
  };

  const handleToggleSameAsPhone = (checked: boolean) => {
    setSameAsPhone(checked);
    if (checked) {
      setWhatsappNumbers(phone);
    }
  };

  const validate = () => {
    const errs: { name?: string; phone?: string; gstin?: string } = {};
    if (!name.trim()) {
      errs.name = 'Party or business name is required';
    }
    if (!phone.trim()) {
      errs.phone = 'Contact phone number is required';
    } else if (phone.replace(/\D/g, '').length < 10) {
      errs.phone = 'Enter a valid 10-digit mobile number';
    }

    if (gstin.trim()) {
      const cleanGst = gstin.trim().toUpperCase();
      const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstRegex.test(cleanGst)) {
        errs.gstin = 'Invalid GSTIN format (e.g. 24AAAAA0000A1Z5)';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validate()) return;

    const opBalNum = parseFloat(openingBalance) || 0;
    const credLimitNum = creditLimit ? parseFloat(creditLimit) || 0 : undefined;

    const trimmedCity = city.trim();
    if (trimmedCity) {
      rememberCity(trimmedCity);
    }

    const newParty: Party = {
      id: `party-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: name.trim(),
      shortName: shortName.trim().toUpperCase() || undefined,
      type: partyType,
      phone: phone.trim(),
      whatsappNumbers: (sameAsPhone ? phone : whatsappNumbers).trim() || phone.trim(),
      email: email.trim() || undefined,
      city: trimmedCity || undefined,
      address: address.trim() || undefined,
      gstin: gstin.trim().toUpperCase() || undefined,
      bankAccount: partyType === 'manufacturer' ? bankAccount.trim() || undefined : undefined,
      ifscCode: partyType === 'manufacturer' ? ifscCode.trim().toUpperCase() || undefined : undefined,
      qrCodeDetail: partyType === 'manufacturer' ? qrCodeDetail.trim() || undefined : undefined,
      paymentModeType: partyType === 'manufacturer' ? paymentModeType : undefined,
      taxPreference:
        partyType === 'manufacturer' && paymentModeType === 'direct_qr'
          ? 'non_gst'
          : partyType === 'manufacturer' && paymentModeType === 'gst_bank'
          ? 'gst'
          : taxPreference,
      preferredPaymentMode:
        partyType === 'manufacturer' && paymentModeType === 'direct_qr'
          ? 'qr_code'
          : preferredPaymentMode,
      openingBalance: opBalNum,
      openingBalanceType,
      creditLimit: credLimitNum,
    };

    onAddParty(newParty);
    notifyStorageSynced(`Created New ${partyType === 'customer' ? 'Customer' : 'Manufacturer'}: ${newParty.name}`);
    recordOfflineAction('PARTY_UPDATE', `Added ${newParty.name} (${newParty.type})`);
    recordAuditLog(
      'CREATE_PARTY',
      'Party',
      `Created ${partyType === 'customer' ? 'Customer' : 'Manufacturer'} "${newParty.name}" via Quick Actions`,
      newParty.id,
      newParty,
      'User',
      'info'
    );

    setCreatedParty(newParty);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs no-print overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 text-white flex items-center justify-between border-b border-indigo-900/50">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                  Create New Party
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                    Quick Action
                  </span>
                </h3>
                <p className="text-xs text-slate-300">
                  Register a customer or supplier directly into your business directory
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Success Banner if Created */}
          {createdParty ? (
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-black text-slate-900">
                  Party Successfully Created!
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  <strong className="text-indigo-600 font-bold">{createdParty.name}</strong> has been saved to your {createdParty.type === 'customer' ? 'Customer' : 'Manufacturer'} directory.
                </p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-left text-xs space-y-1.5 font-mono text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-400">Type:</span>
                  <span className="font-bold uppercase text-slate-800">{createdParty.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Phone:</span>
                  <span className="font-bold text-slate-800">{createdParty.phone}</span>
                </div>
                {createdParty.city && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">City:</span>
                    <span className="font-bold text-slate-800">{createdParty.city}</span>
                  </div>
                )}
                {createdParty.gstin && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">GSTIN:</span>
                    <span className="font-bold text-indigo-700">{createdParty.gstin}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                {createdParty.type === 'customer' && onStartSaleWithParty && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartSaleWithParty(createdParty);
                    }}
                    className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ReceiptIndianRupee className="w-4 h-4" />
                    Create New Sale for this Party
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* Main Form */
            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Party Type Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Party Category <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPartyType('customer');
                      setOpeningBalanceType('debit');
                    }}
                    className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer transition-all ${
                      partyType === 'customer'
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    Customer (Client)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPartyType('manufacturer');
                      setOpeningBalanceType('credit');
                    }}
                    className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer transition-all ${
                      partyType === 'manufacturer'
                        ? 'bg-purple-50 border-purple-500 text-purple-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Factory className="w-4 h-4" />
                    Manufacturer (Supplier)
                  </button>
                </div>
              </div>

              {/* Business Name & Short Code */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Party / Business Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Shree Ganesh Polymers, Reliance Ltd"
                      className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${
                        errors.name ? 'border-rose-400 ring-1 ring-rose-300' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  {errors.name && <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Short Code <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value.toUpperCase())}
                    placeholder="e.g. SGP, BLJ"
                    maxLength={6}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white uppercase font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Phone & WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Phone / Mobile <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="+91 98250 12345"
                      className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${
                        errors.phone ? 'border-rose-400 ring-1 ring-rose-300' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  {errors.phone && <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">WhatsApp Number</label>
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsPhone}
                        onChange={(e) => handleToggleSameAsPhone(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-0"
                      />
                      Same as Phone
                    </label>
                  </div>
                  <div className="relative">
                    <MessageSquare className="w-4 h-4 text-emerald-500 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      disabled={sameAsPhone}
                      value={sameAsPhone ? phone : whatsappNumbers}
                      onChange={(e) => setWhatsappNumbers(e.target.value)}
                      placeholder="+91 98250 12345"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* City Smart Combobox (Blank by default, remembers saved cities) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">City / District</label>
                  <span className="text-[10px] text-slate-400">
                    {citySuggestions.length > 0 ? 'Type or pick from saved cities' : 'Type city name'}
                  </span>
                </div>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    list="quick-add-city-suggestions"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                    autoComplete="off"
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="quick-add-city-suggestions">
                    {citySuggestions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* GSTIN & Tax Preference */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">GSTIN Number</label>
                    <span className="text-[10px] text-slate-400">Optional</span>
                  </div>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setGstin(val);
                      if (val.length === 15) {
                        setTaxPreference('gst');
                      }
                    }}
                    placeholder="24AAAAA0000A1Z5"
                    maxLength={15}
                    className={`w-full px-3 py-2 text-xs rounded-xl border uppercase font-mono bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${
                      errors.gstin ? 'border-rose-400 ring-1 ring-rose-300' : 'border-slate-300'
                    }`}
                  />
                  {errors.gstin && <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.gstin}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tax Preference
                  </label>
                  <select
                    value={taxPreference}
                    onChange={(e) => setTaxPreference(e.target.value as TaxType)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="gst">GST Registered (Standard B2B)</option>
                    <option value="non_gst">Non-GST / Estimate (Local Retail)</option>
                  </select>
                </div>
              </div>

              {/* Manufacturer Payment Channel (Single Ledger Hybrid Support) */}
              {partyType === 'manufacturer' && (
                <div className="p-3 bg-purple-50/50 rounded-2xl border border-purple-200/80 space-y-2.5">
                  <label className="block text-xs font-bold text-purple-950">
                    Manufacturer Payment Type
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModeType('gst_bank');
                        setTaxPreference('gst');
                        setPreferredPaymentMode('bank_transfer');
                      }}
                      className={`py-1.5 px-2 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                        paymentModeType === 'gst_bank'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      GST Bank
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModeType('direct_qr');
                        setTaxPreference('non_gst');
                        setPreferredPaymentMode('qr_code');
                      }}
                      className={`py-1.5 px-2 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                        paymentModeType === 'direct_qr'
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Direct QR / Cash
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModeType('both');
                      }}
                      className={`py-1.5 px-2 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                        paymentModeType === 'both'
                          ? 'bg-[#243333] text-white border-[#243333]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Both (Hybrid)
                    </button>
                  </div>

                  {(paymentModeType === 'gst_bank' || paymentModeType === 'both') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={bankAccount}
                        onChange={(e) => setBankAccount(e.target.value)}
                        placeholder="GST Bank Account #"
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="IFSC Code (e.g. HDFC0001234)"
                        className="w-full px-2.5 py-1.5 text-xs font-mono uppercase rounded-lg border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}

                  {(paymentModeType === 'direct_qr' || paymentModeType === 'both') && (
                    <input
                      type="text"
                      value={qrCodeDetail}
                      onChange={(e) => setQrCodeDetail(e.target.value)}
                      placeholder="UPI / Direct QR ID (e.g. vendor@upi)"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                  )}
                </div>
              )}

              {/* Financial Balance & Credit Limit */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-indigo-600" />
                    Opening Balance & Credit Terms
                  </span>
                  <span className="text-[10px] text-slate-400">Optional initial balance</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Opening Balance (₹)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={openingBalance}
                        onChange={(e) => setOpeningBalance(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                      <select
                        value={openingBalanceType}
                        onChange={(e) => setOpeningBalanceType(e.target.value as 'debit' | 'credit')}
                        className="px-2 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-bold cursor-pointer"
                        title="Debit = Party owes us; Credit = We owe party"
                      >
                        <option value="debit">Dr (Receivable)</option>
                        <option value="credit">Cr (Payable)</option>
                      </select>
                    </div>
                  </div>

                  {partyType === 'customer' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Credit Limit (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={creditLimit}
                        onChange={(e) => setCreditLimit(e.target.value)}
                        placeholder="e.g. 100000"
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Preferred Payment Mode
                      </label>
                      <select
                        value={preferredPaymentMode}
                        onChange={(e) => setPreferredPaymentMode(e.target.value as PaymentMode)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-bold cursor-pointer"
                      >
                        <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                        <option value="qr_code">Direct QR Code / UPI</option>
                        <option value="cash">Cash</option>
                        <option value="cheque">Cheque</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-md hover:shadow-indigo-500/25 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Save Party
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
