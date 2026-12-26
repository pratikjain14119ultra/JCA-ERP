import React from 'react';
import { AlertCircle, Building2, CheckCircle2, ExternalLink, MessageSquare, QrCode, UserCheck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { VoiceMicButton } from '../VoiceMicButton';
import { getWhatsAppDirectLink, openGSTPortalVerification, validateGSTIN } from '../../utils/gstValidator';
import { type ManufacturerPaymentModeType } from '../../types';

export interface BillPartySectionProps {
  activeCustomerCreditLimit: any;
  activeCustomerExistingOutstanding: any;
  autoNumbers: any;
  billNumber: any;
  creditLimitExceededBy: any;
  currentBillCustBalanceDue: any;
  custAddressInput: any;
  custCityInput: any;
  custCreditLimitInput: any;
  custEmailInput: any;
  custGstinInput: any;
  custMode: any;
  custName: any;
  custTaxType: any;
  custWhatsappInput: any;
  customCustName: any;
  customMfgName: any;
  customerAutofillFeedback: any;
  customers: any;
  gstEnabled?: boolean;
  gstRatePercent?: number;
  initialBillNumber: any;
  isCreditLimitExceeded: any;
  isEditing?: boolean;
  isNonGstUnlocked: any;
  manufacturers: any;
  mfgBankAccountInput: any;
  mfgCityInput: any;
  mfgGstinInput: any;
  mfgIfscInput: any;
  mfgMode: any;
  mfgPaymentModeType: any;
  mfgPhoneInput: any;
  mfgQrDetailInput: any;
  mfgShortNameInput: any;
  mfgTaxType: any;
  onChangePurchaseGstRate?: (rate: number) => void;
  onChangePurchaseTaxSupplyType?: (supplyType: 'intra_state' | 'inter_state') => void;
  onSelectPurchaseSeries?: (series: 'series_1' | 'series_2' | 'series_3') => void;
  onToggleGst?: (enabled: boolean) => void;
  onTogglePurchaseGst?: (enabled: boolean) => void;
  projectedCustomerBalance: any;
  purchaseGstEnabled?: boolean;
  purchaseGstRatePercent?: number;
  purchaseSeries?: 'series_1' | 'series_2' | 'series_3';
  purchaseSeriesSnapshot?: any;
  purchaseTaxSupplyType?: 'intra_state' | 'inter_state';
  savedCityOptions: any;
  selectedCustId: any;
  selectedMfgId: any;
  seriesSnapshot?: any;
  setBillNumber: any;
  setCustAddressInput: any;
  setCustCityInput: any;
  setCustCreditLimitInput: any;
  setCustEmailInput: any;
  setCustGstinInput: any;
  setCustMode: any;
  setCustTaxType: any;
  setCustWhatsappInput: any;
  setCustomCustName: any;
  setCustomMfgName: any;
  setCustomerAutofillFeedback: any;
  setMfgBankAccountInput: any;
  setMfgCityInput: any;
  setMfgGstinInput: any;
  setMfgIfscInput: any;
  setMfgMode: any;
  setMfgPaymentModeType: any;
  setMfgPhoneInput: any;
  setMfgQrDetailInput: any;
  setMfgShortNameInput: any;
  setMfgTaxType: any;
  setSelectedCustId: any;
  setSelectedMfgId: any;
  setVendorInvoiceNumber?: (val: string) => void;
  taxSupplyType?: 'intra_state' | 'inter_state';
  vendorInvoiceNumber?: string;
}

export const BillPartySection: React.FC<BillPartySectionProps> = ({ activeCustomerCreditLimit, activeCustomerExistingOutstanding, autoNumbers, billNumber, creditLimitExceededBy, currentBillCustBalanceDue, custAddressInput, custCityInput, custCreditLimitInput, custEmailInput, custGstinInput, custMode, custName, custTaxType, custWhatsappInput, customCustName, customMfgName, customerAutofillFeedback, customers, gstEnabled, gstRatePercent = 18, initialBillNumber, isCreditLimitExceeded, isEditing = false, isNonGstUnlocked, manufacturers, mfgBankAccountInput, mfgCityInput, mfgGstinInput, mfgIfscInput, mfgMode, mfgPaymentModeType, mfgPhoneInput, mfgQrDetailInput, mfgShortNameInput, mfgTaxType, onChangePurchaseGstRate, onChangePurchaseTaxSupplyType, onSelectPurchaseSeries, onToggleGst, onTogglePurchaseGst, projectedCustomerBalance, purchaseGstEnabled, purchaseGstRatePercent = 18, purchaseSeries = 'series_1', purchaseSeriesSnapshot, purchaseTaxSupplyType = 'intra_state', savedCityOptions, selectedCustId, selectedMfgId, seriesSnapshot, setBillNumber, setCustAddressInput, setCustCityInput, setCustCreditLimitInput, setCustEmailInput, setCustGstinInput, setCustMode, setCustTaxType, setCustWhatsappInput, setCustomCustName, setCustomMfgName, setCustomerAutofillFeedback, setMfgBankAccountInput, setMfgCityInput, setMfgGstinInput, setMfgIfscInput, setMfgMode, setMfgPaymentModeType, setMfgPhoneInput, setMfgQrDetailInput, setMfgShortNameInput, setMfgTaxType, setSelectedCustId, setSelectedMfgId, setVendorInvoiceNumber, taxSupplyType = 'intra_state', vendorInvoiceNumber = '' }) => {
  const effectiveGstOn = gstEnabled !== undefined ? gstEnabled : custTaxType === 'gst';
  const effectivePurchaseGstOn = purchaseGstEnabled !== undefined ? purchaseGstEnabled : mfgTaxType === 'gst';
  const nextSeries1No = seriesSnapshot?.series_1?.nextAuto || autoNumbers.gstBillNo;
  const nextSeries2No = seriesSnapshot?.series_2?.nextAuto || autoNumbers.nonGstBillNo;
  const nextPurSeries1No = purchaseSeriesSnapshot?.series_1?.nextAuto || 'PUR-2627-001';
  const nextPurSeries2No = purchaseSeriesSnapshot?.series_2?.nextAuto || 'PUR-NGST-001';
  const nextPurSeries3No = purchaseSeriesSnapshot?.series_3?.nextAuto || 'PUR-DOC-001';
  return (
    <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100/80">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Customer Details</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Client selection, delivery & billing address, GSTIN verification, credit risk, and factory routing
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  {custName ? custName : 'Client Setup'}
                </span>
                {activeCustomerCreditLimit > 0 && (
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                    isCreditLimitExceeded
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    Limit: {formatCurrency(activeCustomerCreditLimit)}
                  </span>
                )}
              </div>
            </div>

            {/* Party Selection: Customer vs Manufacturer Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch pt-1">
            {/* Customer Selector */}
            <div className="px-4 pb-4 pt-5 bg-white rounded-xl border border-slate-200 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-indigo-600 tracking-wider leading-normal">
                  Client / Customer
                </span>
                {customers.length > 0 && (
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCustMode('saved')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        custMode === 'saved'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Saved
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustMode('new')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        custMode === 'new'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      + New
                    </button>
                  </div>
                )}
              </div>

              {custMode === 'saved' && customers.length > 0 ? (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Select Customer
                  </label>
                  <select
                    value={selectedCustId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'new') {
                        setCustMode('new');
                        setSelectedCustId('');
                        setCustomCustName('');
                        setCustCityInput('');
                        setCustAddressInput('');
                        setCustEmailInput('');
                        setCustWhatsappInput('');
                        setCustGstinInput('');
                        setCustCreditLimitInput('');
                        setCustomerAutofillFeedback(null);
                        return;
                      }
                      setSelectedCustId(val);
                      if (!val) {
                        setCustCityInput('');
                        setCustAddressInput('');
                        setCustEmailInput('');
                        setCustWhatsappInput('');
                        setCustGstinInput('');
                        setCustCreditLimitInput('');
                        setCustomerAutofillFeedback(null);
                      } else {
                        const cust = customers.find((c) => c.id === val);
                        if (cust) {
                          if (!isEditing) {
                            if (onToggleGst) {
                              onToggleGst(cust.taxPreference === 'gst');
                            } else {
                              setCustTaxType(cust.taxPreference);
                              if (billNumber.startsWith('JP-') || billNumber.startsWith('EST-') || billNumber.startsWith('NGST-') || billNumber === '') {
                                setBillNumber(cust.taxPreference === 'non_gst' ? nextSeries2No : nextSeries1No);
                              }
                            }
                          }
                          setCustCityInput(cust.city || '');
                          setCustAddressInput(cust.address || '');
                          setCustEmailInput(cust.email || '');
                          setCustWhatsappInput(cust.whatsappNumbers || cust.phone || '');
                          setCustGstinInput(cust.gstin || '');
                          setCustCreditLimitInput(cust.creditLimit !== undefined ? cust.creditLimit.toString() : '');
                          setCustomerAutofillFeedback(
                            `Auto-filled Address (${cust.address ? 'Found' : 'Default'}) & GSTIN (${cust.gstin || 'None'}) from saved profile for ${cust.name}`
                          );
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer text-slate-900"
                  >
                    <option value="">-- Select Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.city ? `(${c.city})` : ''} — {c.taxPreference === 'gst' ? 'GST' : 'Non-GST'}
                      </option>
                    ))}
                    <option value="new">+ Type New Customer Name...</option>
                  </select>

                  {customerAutofillFeedback && selectedCustId && (
                    <div className="mt-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] font-bold text-emerald-800 flex items-center justify-between animate-in fade-in">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{customerAutofillFeedback}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomerAutofillFeedback(null)}
                        className="text-emerald-500 hover:text-emerald-700 font-bold ml-2 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-800">
                      Customer / Client Name
                    </label>
                    <VoiceMicButton
                      onTranscript={(spokenText) =>
                        setCustomCustName((prev) => (prev ? `${prev} ${spokenText}` : spokenText))
                      }
                      title="Dictate customer name using voice speech-to-text"
                      size="sm"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Enter or dictate customer name (e.g. Kohinoor Farsan)"
                    value={customCustName}
                    onChange={(e) => setCustomCustName(e.target.value)}
                    className="w-full px-3 py-2 bg-indigo-50/40 border border-indigo-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all"
                    autoFocus
                  />
                  <p className="text-[10px] text-indigo-600 font-medium mt-1">
                    ✨ Will be automatically added to your Customer Ledger.
                  </p>
                </div>
              )}

              {/* Customer Location / City Field (Blank Smart Combobox) */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-800">
                    Location / City
                  </label>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {savedCityOptions.length > 0 ? 'Smart Autocomplete' : 'Remembered after saving'}
                  </span>
                </div>
                <input
                  type="text"
                  list="billform-cust-city-suggestions"
                  placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                  value={custCityInput}
                  onChange={(e) => setCustCityInput(e.target.value)}
                  autoComplete="off"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                />
                <datalist id="billform-cust-city-suggestions">
                  {savedCityOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              {/* Customer Full Address */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Full Dispatch / Billing Address
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Shop No. 4, Main Road, Industrial Area"
                  value={custAddressInput}
                  onChange={(e) => setCustAddressInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all resize-none"
                />
              </div>

              {/* Email ID & WhatsApp Numbers (Multiple allowed) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Official Email ID
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. billing@company.com"
                    value={custEmailInput}
                    onChange={(e) => setCustEmailInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                    <span>WhatsApp Number(s)</span>
                    <span className="text-[9px] text-emerald-600 font-extrabold">📱 Direct Chat Enabled</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345, +91 94261 11223"
                    value={custWhatsappInput}
                    onChange={(e) => setCustWhatsappInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                  {custWhatsappInput.trim().length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {getWhatsAppDirectLink(custWhatsappInput, `Hello ${customCustName || 'Customer'}, regarding invoice ${initialBillNumber || ''} from Jainam ERP.`).map((item, idx) => (
                        <a
                          key={idx}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600" />
                          <span>Chat ({item.number})</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* GSTIN Number with Auto-Verification */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Customer GSTIN (15 Digits)</span>
                  <span className="text-[9px] text-indigo-600 font-extrabold">Auto-Cross Checked</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="Enter 15-character GSTIN"
                    value={custGstinInput}
                    onChange={(e) => setCustGstinInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-extrabold tracking-wider uppercase text-slate-900 outline-none"
                  />
                  {custGstinInput.trim().length === 15 && (
                    <div className="absolute right-2 top-1.5 flex items-center gap-1">
                      {validateGSTIN(custGstinInput).isValid ? (
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Valid GST
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 text-rose-600" /> Invalid Structure
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {custGstinInput.trim().length > 0 && (
                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    {(() => {
                      const res = validateGSTIN(custGstinInput);
                      if (res.isValid) {
                        return (
                          <span className="text-emerald-700 font-bold">
                            📍 State: {res.stateName} | Entity: {res.entityType} | PAN: {res.panNumber}
                          </span>
                        );
                      } else {
                        return <span className="text-rose-600 font-medium">{res.errorMessage}</span>;
                      }
                    })()}
                    <button
                      type="button"
                      onClick={() => openGSTPortalVerification(custGstinInput)}
                      className="text-indigo-600 hover:text-indigo-800 font-bold inline-flex items-center gap-1 shrink-0 ml-2 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Govt Portal Cross-Check
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Active Tax &amp; Series Status</span>
                  <span className="text-[10px] text-indigo-600 font-bold">
                    {effectiveGstOn
                      ? `GST ${gstRatePercent}% · ${taxSupplyType === 'inter_state' ? 'IGST' : 'CGST + SGST'}`
                      : 'GST OFF · Estimate'}
                  </span>
                </label>
                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleGst) {
                        onToggleGst(true);
                      } else {
                        setCustTaxType('gst');
                        if (!isEditing) setBillNumber(nextSeries1No);
                      }
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      effectiveGstOn
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>TAX INVOICE ({effectiveGstOn ? `${gstRatePercent}% GST` : 'With GST'})</span>
                    <span
                      className={`text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded ${
                        effectiveGstOn ? 'bg-emerald-800 text-emerald-100' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      Series 1: {nextSeries1No}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleGst) {
                        onToggleGst(false);
                      } else {
                        setCustTaxType('non_gst');
                        if (!isEditing) setBillNumber(nextSeries2No);
                      }
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      !effectiveGstOn
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>ESTIMATE (No GST)</span>
                    <span
                      className={`text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded ${
                        !effectiveGstOn ? 'bg-amber-700 text-amber-100' : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      Series 2: {nextSeries2No}
                    </span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Synced with Summary Totals GST toggle &amp; rate selector. Changing either updates the Invoice Series automatically.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Assigned Credit Limit (₹)</span>
                  <span className="text-[10px] text-indigo-600 font-extrabold">💳 Credit Risk Limit</span>
                </label>
                <input
                  type="number"
                  step="1000"
                  placeholder="e.g. 100000 (0 or blank for no limit)"
                  value={custCreditLimitInput}
                  onChange={(e) => setCustCreditLimitInput(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-extrabold text-indigo-950 outline-none"
                />
              </div>

              {/* Customer Credit Limit & Exposure Indicator */}
              {activeCustomerCreditLimit > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 flex items-center gap-1">
                      <span>Assigned Credit Limit:</span>
                      <strong className="text-slate-900 font-extrabold">
                        {formatCurrency(activeCustomerCreditLimit)}
                      </strong>
                    </span>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                      isCreditLimitExceeded
                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    }`}>
                      {isCreditLimitExceeded ? '⚠️ Limit Exceeded' : '✓ Within Credit Limit'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5 text-[11px]">
                    <div className="flex justify-between font-semibold text-slate-600">
                      <span>Current Account Balance:</span>
                      <span className="text-slate-900 font-bold">{formatCurrency(activeCustomerExistingOutstanding)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-slate-600">
                      <span>This Bill Unpaid Balance:</span>
                      <span className="text-indigo-700 font-bold">{formatCurrency(currentBillCustBalanceDue)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-slate-800 pt-1 border-t border-slate-200">
                      <span>Projected Total Exposure:</span>
                      <span className={isCreditLimitExceeded ? 'text-rose-600 font-black' : 'text-slate-900 font-black'}>
                        {formatCurrency(projectedCustomerBalance)}
                      </span>
                    </div>

                    {/* Visual Limit Progress Meter */}
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isCreditLimitExceeded
                            ? 'bg-rose-500'
                            : (projectedCustomerBalance / activeCustomerCreditLimit) > 0.8
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((projectedCustomerBalance / activeCustomerCreditLimit) * 100))}%`
                        }}
                      />
                    </div>

                    {isCreditLimitExceeded && (
                      <div className="p-2 bg-rose-50 border border-rose-300 rounded-lg text-rose-900 text-[11px] font-bold space-y-0.5 mt-1">
                        <div className="flex items-center gap-1 text-rose-800 font-black">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>⚠️ CREDIT RISK WARNING</span>
                        </div>
                        <p className="font-medium leading-relaxed text-[10.5px]">
                          {custName || 'Customer'}'s assigned credit limit is {formatCurrency(activeCustomerCreditLimit)}.
                          This bill will breach their limit by <strong>{formatCurrency(creditLimitExceededBy)}</strong>.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Manufacturer Selector */}
            <div className="px-4 pb-4 pt-5 bg-white rounded-xl border border-slate-200 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-purple-700 tracking-wider leading-normal">
                  Manufacturer / Factory
                </span>
                {manufacturers.length > 0 && (
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setMfgMode('saved')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        mfgMode === 'saved'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Saved
                    </button>
                    <button
                      type="button"
                      onClick={() => setMfgMode('new')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        mfgMode === 'new'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      + New
                    </button>
                  </div>
                )}
              </div>

              {mfgMode === 'saved' && manufacturers.length > 0 ? (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Select Manufacturer
                  </label>
                  <select
                    value={selectedMfgId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'new') {
                        setMfgMode('new');
                        setSelectedMfgId('');
                        setCustomMfgName('');
                        setMfgCityInput('');
                        setMfgShortNameInput('');
                        setMfgGstinInput('');
                        setMfgPhoneInput('');
                        setMfgPaymentModeType('gst_bank');
                        setMfgBankAccountInput('');
                        setMfgIfscInput('');
                        setMfgQrDetailInput('');
                        return;
                      }
                      setSelectedMfgId(val);
                      if (!val) {
                        setMfgCityInput('');
                        setMfgShortNameInput('');
                        setMfgGstinInput('');
                        setMfgPhoneInput('');
                        setMfgBankAccountInput('');
                        setMfgIfscInput('');
                        setMfgQrDetailInput('');
                      } else {
                        const mfg = manufacturers.find((m) => m.id === val);
                        if (mfg) {
                          const modeType: ManufacturerPaymentModeType =
                            mfg.paymentModeType || (mfg.taxPreference === 'non_gst' ? 'direct_qr' : 'gst_bank');
                          setMfgPaymentModeType(modeType);
                          setMfgTaxType(
                            modeType === 'direct_qr' ? 'non_gst' : modeType === 'gst_bank' ? 'gst' : mfg.taxPreference
                          );
                          setMfgCityInput(mfg.city || '');
                          setMfgShortNameInput(mfg.shortName || '');
                          setMfgGstinInput(mfg.gstin || '');
                          setMfgPhoneInput(mfg.phone || '');
                          setMfgBankAccountInput(mfg.bankAccount || '');
                          setMfgIfscInput(mfg.ifscCode || '');
                          setMfgQrDetailInput(mfg.qrCodeDetail || '');
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer text-slate-900"
                  >
                    <option value="">-- Select Manufacturer --</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.shortName ? `[${m.shortName}]` : ''} (
                        {m.paymentModeType === 'both'
                          ? 'Hybrid: GST + QR'
                          : m.taxPreference === 'gst'
                          ? 'GST Bank'
                          : 'Direct QR / Cash'}
                        )
                      </option>
                    ))}
                    <option value="new">+ Type New Manufacturer Name...</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Manufacturer / Factory Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter manufacturer / vendor name"
                    value={customMfgName}
                    onChange={(e) => setCustomMfgName(e.target.value)}
                    className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all"
                  />
                </div>
              )}

              {/* City (Blank Smart Combobox) & Short Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Location / City
                  </label>
                  <input
                    type="text"
                    list="billform-mfg-city-suggestions"
                    placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                    value={mfgCityInput}
                    onChange={(e) => setMfgCityInput(e.target.value)}
                    autoComplete="off"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                  <datalist id="billform-mfg-city-suggestions">
                    {savedCityOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-purple-900 mb-1">
                    Short Name / Ledger Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BLJ, JP, SHREE"
                    value={mfgShortNameInput}
                    onChange={(e) => setMfgShortNameInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-purple-50/50 border border-purple-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-purple-950 outline-none uppercase tracking-wider"
                  />
                </div>
              </div>

              {/* Vendor GSTIN & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Vendor GSTIN
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="15-character GSTIN"
                    value={mfgGstinInput}
                    onChange={(e) => setMfgGstinInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-mono font-bold uppercase text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Vendor Phone
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345"
                    value={mfgPhoneInput}
                    onChange={(e) => setMfgPhoneInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                </div>
              </div>

              {/* Independent Purchase / Manufacturer GST & Series Routing */}
              <div className="p-2.5 bg-purple-50/40 border border-purple-200/80 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-black text-purple-950">
                    Purchase GST &amp; Series (Independent)
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                      effectivePurchaseGstOn
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {effectivePurchaseGstOn
                      ? `ITC Eligible · ${purchaseGstRatePercent}% ${purchaseTaxSupplyType === 'inter_state' ? 'IGST' : 'CGST+SGST'}`
                      : 'No ITC / Non-GST Purchase'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectPurchaseSeries) onSelectPurchaseSeries('series_1');
                      else if (onTogglePurchaseGst) onTogglePurchaseGst(true);
                      else setMfgTaxType('gst');
                    }}
                    className={`py-1.5 px-1.5 text-[10px] font-bold rounded-md border cursor-pointer text-center leading-tight ${
                      purchaseSeries === 'series_1'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    <div>S1 · With GST</div>
                    <div className="font-mono text-[9px] opacity-85">{nextPurSeries1No}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectPurchaseSeries) onSelectPurchaseSeries('series_2');
                      else if (onTogglePurchaseGst) onTogglePurchaseGst(false);
                      else setMfgTaxType('non_gst');
                    }}
                    className={`py-1.5 px-1.5 text-[10px] font-bold rounded-md border cursor-pointer text-center leading-tight ${
                      purchaseSeries === 'series_2'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                    }`}
                  >
                    <div>S2 · No GST</div>
                    <div className="font-mono text-[9px] opacity-85">{nextPurSeries2No}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectPurchaseSeries) onSelectPurchaseSeries('series_3');
                    }}
                    className={`py-1.5 px-1.5 text-[10px] font-bold rounded-md border cursor-pointer text-center leading-tight ${
                      purchaseSeries === 'series_3'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50'
                    }`}
                  >
                    <div>S3 · Draft</div>
                    <div className="font-mono text-[9px] opacity-85">{nextPurSeries3No}</div>
                  </button>
                </div>

                {setVendorInvoiceNumber && (
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Vendor&apos;s Actual Invoice # (stored alongside internal serial)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. RI/2026-27/369"
                      value={vendorInvoiceNumber}
                      onChange={(e) => setVendorInvoiceNumber(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-purple-200 focus:border-purple-500 rounded-md text-xs font-mono font-bold text-slate-900 outline-none"
                    />
                  </div>
                )}

                {effectivePurchaseGstOn && onChangePurchaseGstRate && (
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                      {[0, 5, 12, 18, 28].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onChangePurchaseGstRate(r)}
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer tabular-nums ${
                            purchaseGstRatePercent === r
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {r}%
                        </button>
                      ))}
                    </div>
                    {onChangePurchaseTaxSupplyType && (
                      <select
                        value={purchaseTaxSupplyType}
                        onChange={(e) =>
                          onChangePurchaseTaxSupplyType(e.target.value as 'intra_state' | 'inter_state')
                        }
                        className="px-2 py-1 bg-white border border-slate-200 rounded-md text-[10px] font-bold text-slate-800 cursor-pointer"
                      >
                        <option value="intra_state">CGST + SGST</option>
                        <option value="inter_state">IGST</option>
                      </select>
                    )}
                  </div>
                )}
              </div>

              {/* Manufacturer Payment Type (Supports Single-Ledger Hybrid Vendors) */}
              <div className="space-y-2.5 pt-1">
                <label className="block text-xs font-bold text-slate-800">
                  Manufacturer Payment Type
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('gst_bank');
                      if (onTogglePurchaseGst) onTogglePurchaseGst(true);
                      else setMfgTaxType('gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'gst_bank'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">GST Bank</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('direct_qr');
                      if (onTogglePurchaseGst) onTogglePurchaseGst(false);
                      else setMfgTaxType('non_gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'direct_qr'
                        ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Direct QR / Cash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('both');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'both'
                        ? 'bg-[#243333] text-white border-[#243333] shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">Both (Hybrid / Mixed)</span>
                  </button>
                </div>

                {/* Hybrid mode bill-level tax series toggle (keeps vendor in one single ledger) */}
                {mfgPaymentModeType === 'both' && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700">
                        This Purchase Series:
                      </span>
                      <div className="inline-flex rounded-md border border-slate-200 overflow-hidden bg-white">
                        <button
                          type="button"
                          onClick={() => {
                            if (onTogglePurchaseGst) onTogglePurchaseGst(true);
                            else setMfgTaxType('gst');
                          }}
                          className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                            effectivePurchaseGstOn
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          GST ({purchaseGstRatePercent > 0 ? `${purchaseGstRatePercent}%` : '18%'})
                        </button>
                        {isNonGstUnlocked && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onTogglePurchaseGst) onTogglePurchaseGst(false);
                              else setMfgTaxType('non_gst');
                            }}
                            className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                              !effectivePurchaseGstOn
                                ? 'bg-purple-700 text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            Non-GST / Cash
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Single ledger stores both GST Bank &amp; Direct QR/Cash details without duplicate vendor accounts.
                    </p>
                  </div>
                )}

                {/* Conditional / Dual Payment Detail Fields */}
                <div className="space-y-2 pt-0.5">
                  {(mfgPaymentModeType === 'gst_bank' || mfgPaymentModeType === 'both') && (
                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-200/80 rounded-lg space-y-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        GST Bank Account (NEFT / RTGS Reconciliation)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Account Number"
                          value={mfgBankAccountInput}
                          onChange={(e) => setMfgBankAccountInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-emerald-200 focus:border-emerald-500 rounded-md text-xs font-mono font-semibold text-slate-900 outline-none"
                        />
                        <input
                          type="text"
                          placeholder="IFSC Code"
                          value={mfgIfscInput}
                          onChange={(e) => setMfgIfscInput(e.target.value.toUpperCase())}
                          className="w-full px-2.5 py-1.5 bg-white border border-emerald-200 focus:border-emerald-500 rounded-md text-xs font-mono font-semibold uppercase text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {(mfgPaymentModeType === 'direct_qr' || mfgPaymentModeType === 'both') && (
                    <div className="p-2.5 bg-purple-50/50 border border-purple-200/80 rounded-lg space-y-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-purple-800">
                        UPI / Direct QR ID (Cash / QR Payments)
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. vendor@upi or mobile number"
                        value={mfgQrDetailInput}
                        onChange={(e) => setMfgQrDetailInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-purple-200 focus:border-purple-500 rounded-md text-xs font-semibold text-slate-900 outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
    </>
  );
};
